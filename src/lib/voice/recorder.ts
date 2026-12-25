// The recorder as a small state machine: idle → recording → uploading → review, or error.
// Browser APIs come in through `deps`, so tests drive it with a fake `MediaRecorder`.
// iOS can end the microphone by itself and can leave out `onstop` or the last `dataavailable`
// (https://bugs.webkit.org/show_bug.cgi?id=232981), so no step waits for an event without a limit.
import {
	isWebKit,
	microphoneFailure,
	noDataFailure,
	pickMimeType,
	uploadFailure,
	uploadTimeout,
	type AudioUpload,
	type VoiceFailure
} from './answer';

/** About 240 KB a minute: a 2-minute answer stays under the 1 MB upload limit. */
export const AUDIO_BITS_PER_SECOND = 32_000;
const TICK_MS = 100;
/** Much shorter slices come out empty on iOS 26: https://bugs.webkit.org/show_bug.cgi?id=301507 */
const TIMESLICE_MS = 1000;
const STOP_TIMEOUT_MS = 3000;
const UPLOAD_TIMEOUT_MS = 45_000;
const SILENCE_MS = 3000;
/** About -40 dBFS: above the noise of a quiet room, below soft speech. */
const SOUND_LEVEL = 0.04;

export type TrackLike = {
	stop(): void;
	onended: ((event: Event) => void) | null;
	onmute: ((event: Event) => void) | null;
};
export type StreamLike = { getTracks(): TrackLike[] };
export type RecorderLike = {
	readonly state: string;
	readonly mimeType: string;
	ondataavailable: ((event: BlobEvent) => void) | null;
	onstop: ((event: Event) => void) | null;
	onerror: ((event: ErrorEvent) => void) | null;
	start(timeslice?: number): void;
	stop(): void;
};
export type Meter = {
	listen(stream: StreamLike): void;
	/** 0 to 1, or `null` while the browser does not measure. */
	level(): number | null;
	close(): void;
};
export type UploadResult =
	{ ok: true; upload: AudioUpload } | { ok: false; status: number; code: string | null };

export type RecorderDeps = {
	getUserMedia(): Promise<StreamLike>;
	createRecorder(
		stream: StreamLike,
		options: { mimeType?: string; audioBitsPerSecond: number }
	): RecorderLike;
	isTypeSupported(type: string): boolean;
	webkit: boolean;
	/** Called in the tap, before the permission prompt: iOS keeps a later AudioContext suspended. */
	openMeter(): Meter | null;
	upload(blob: Blob, type: string, signal: AbortSignal): Promise<UploadResult>;
	now(): number;
};

/** `interrupted`: the phone ended the microphone, not the applicant. */
type Take = { blob: Blob; type: string; speakingMs: number; interrupted: boolean };

export type RecorderState =
	| { kind: 'idle' }
	| {
			kind: 'recording';
			elapsedMs: number;
			limitMs: number;
			level: number;
			/** No sound has arrived since the start, for 3 seconds or more. */
			silent: boolean;
	  }
	| { kind: 'uploading' }
	| {
			kind: 'review';
			upload: AudioUpload;
			blob: Blob;
			speakingMs: number;
			interrupted: boolean;
	  }
	| { kind: 'error'; failure: VoiceFailure };

type Options = {
	/** The longest take allowed now: the per-answer limit, or less when the budget is nearly spent. */
	limitMs: () => number;
	onChange: (state: RecorderState) => void;
};

type Media = {
	recorder: RecorderLike;
	stream: StreamLike;
	ticker: ReturnType<typeof setInterval>;
	/** Resolves on `onstop`, also when the browser stops the recorder by itself. */
	stopped: Promise<void>;
	/** What was recorded, from the slices that have arrived; `null` without any. */
	collect(speakingMs: number, interrupted: boolean): Take | null;
	elapsedMs(): number;
};

/** An event that comes late from an old recorder must not stop the next one. */
function silence(recorder: RecorderLike) {
	recorder.ondataavailable = null;
	recorder.onstop = null;
	recorder.onerror = null;
}

function stopTracks(stream: StreamLike) {
	for (const track of stream.getTracks()) {
		track.onended = null;
		track.onmute = null;
		track.stop();
	}
}

/** `null` when `promise` takes longer than `ms`. */
async function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const limit = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), ms)));
	try {
		return await Promise.race([promise, limit]);
	} finally {
		clearTimeout(timer);
	}
}

export function createRecorder(deps: RecorderDeps, { limitMs, onChange }: Options) {
	let state: RecorderState = { kind: 'idle' };
	let rerecords = 0;
	let firstStartedAt: number | null = null;
	let take: Take | null = null;
	let media: Media | null = null;
	let meter: Meter | null = null;
	let starting = false;
	let stopping: Promise<void> | null = null;
	let sending: AbortController | null = null;
	let disposed = false;
	// Raised when the answer is dropped: work that began under an older number must change nothing.
	let run = 0;

	function set(next: RecorderState) {
		state = next;
		if (!disposed) onChange(next);
	}

	function closeMeter() {
		meter?.close();
		meter = null;
	}

	function release() {
		closeMeter();
		if (!media) return;
		clearInterval(media.ticker);
		silence(media.recorder);
		stopTracks(media.stream);
		media = null;
	}

	/** Drops everything in progress: the microphone, the meter, a permission prompt, an upload. */
	function abandon() {
		run += 1;
		starting = false;
		stopping = null;
		sending?.abort();
		sending = null;
		if (media) {
			silence(media.recorder);
			stopRecorder(media.recorder);
		}
		release();
	}

	function stopRecorder(recorder: RecorderLike) {
		try {
			// Already inactive when the browser stopped it together with its track.
			if (recorder.state !== 'inactive') recorder.stop();
		} catch {
			// The slices that arrived are what there is.
		}
	}

	async function upload(current: Take) {
		const mine = run;
		const abort = new AbortController();
		sending = abort;
		set({ kind: 'uploading' });
		let result: UploadResult | null;
		try {
			result = await within(
				deps.upload(current.blob, current.type, abort.signal),
				UPLOAD_TIMEOUT_MS
			);
		} catch {
			result = { ok: false, status: 0, code: null };
		}
		if (run !== mine) return;
		sending = null;
		if (!result) {
			abort.abort();
			set({ kind: 'error', failure: uploadTimeout() });
		} else if (result.ok) {
			const { blob, speakingMs, interrupted } = current;
			set({ kind: 'review', upload: result.upload, blob, speakingMs, interrupted });
		} else {
			set({ kind: 'error', failure: uploadFailure(result.status, result.code) });
		}
	}

	async function start() {
		if (state.kind === 'recording' || state.kind === 'uploading' || media || starting) return;
		const mine = run;
		starting = true;
		meter = deps.openMeter();
		let stream: StreamLike;
		try {
			stream = await deps.getUserMedia();
		} catch {
			if (run !== mine) return;
			starting = false;
			closeMeter();
			set({ kind: 'error', failure: microphoneFailure() });
			return;
		}
		if (run !== mine) return stopTracks(stream);
		starting = false;
		take = null;
		try {
			record(stream);
		} catch {
			if (!media) stopTracks(stream);
			release();
			set({ kind: 'error', failure: noDataFailure() });
		}
	}

	function record(stream: StreamLike) {
		const requested = pickMimeType(deps.isTypeSupported, deps.webkit);
		const recorder = deps.createRecorder(stream, {
			...(requested ? { mimeType: requested } : {}),
			audioBitsPerSecond: AUDIO_BITS_PER_SECOND
		});
		const chunks: Blob[] = [];
		const limit = limitMs();
		const startedAt = deps.now();
		const elapsedMs = () => Math.min(limit, deps.now() - startedAt);
		recorder.ondataavailable = (event) => {
			if (event.data.size > 0) chunks.push(event.data);
		};
		const stopped = new Promise<void>((resolve) => {
			recorder.onstop = () => {
				resolve();
				void stop(true);
			};
		});
		recorder.onerror = () => void stop(true);
		for (const track of stream.getTracks()) {
			track.onended = () => void stop(true);
			track.onmute = () => void stop(true);
		}

		meter?.listen(stream);
		let heard = false;
		let measuredFrom: number | null = null;
		const tick = () => {
			const elapsed = elapsedMs();
			if (elapsed >= limit) return void stop();
			const level = meter?.level() ?? null;
			if (level !== null) {
				measuredFrom ??= deps.now();
				heard ||= level >= SOUND_LEVEL;
			}
			const silent =
				!heard && measuredFrom !== null && deps.now() - measuredFrom >= SILENCE_MS - TICK_MS;
			set({ kind: 'recording', elapsedMs: elapsed, limitMs: limit, level: level ?? 0, silent });
		};
		media = {
			recorder,
			stream,
			ticker: setInterval(tick, TICK_MS),
			stopped,
			elapsedMs,
			collect(speakingMs, interrupted) {
				if (chunks.length === 0) return null;
				const type =
					recorder.mimeType ||
					chunks[0].type ||
					requested ||
					(deps.webkit ? 'audio/mp4' : 'audio/webm');
				return { blob: new Blob(chunks, { type }), type, speakingMs, interrupted };
			}
		};
		recorder.start(TIMESLICE_MS);
		firstStartedAt ??= startedAt;
		set({ kind: 'recording', elapsedMs: 0, limitMs: limit, level: 0, silent: false });
	}

	async function finish(current: Media, interrupted: boolean) {
		const mine = run;
		const speakingMs = current.elapsedMs();
		clearInterval(current.ticker);
		set({ kind: 'uploading' });
		stopRecorder(current.recorder);
		// The tracks stay on until the recorder has written its last slice.
		await within(current.stopped, STOP_TIMEOUT_MS);
		if (run !== mine) return;
		release();
		take = current.collect(speakingMs, interrupted);
		if (take) await upload(take);
		else set({ kind: 'error', failure: noDataFailure() });
	}

	function stop(interrupted = false): Promise<void> {
		if (stopping) return stopping;
		// `onstop` also follows our own `stop()`, when the state has moved on already.
		if (!media || state.kind !== 'recording') return Promise.resolve();
		const current: Promise<void> = finish(media, interrupted).finally(() => {
			if (stopping === current) stopping = null;
		});
		stopping = current;
		return current;
	}

	return {
		get state() {
			return state;
		},
		get rerecords() {
			return rerecords;
		},
		/** When the first take of the current answer began; `null` before any. */
		get firstStartedAt() {
			return firstStartedAt;
		},
		start,
		stop: () => stop(),
		/** While `stop()` still waits for the recorder: its last slice can arrive without them. */
		releaseMicrophone() {
			if (!stopping || !media) return;
			closeMeter();
			stopTracks(media.stream);
		},
		/** Re-sends the kept recording after a failed transcription. */
		async retry() {
			if (state.kind === 'error' && take) await upload(take);
		},
		/** Discards the transcript under review and records a new take. */
		async rerecord() {
			if (state.kind !== 'review') return;
			rerecords += 1;
			set({ kind: 'idle' });
			await start();
		},
		/** After an answer was sent, or when leaving voice: back to a fresh answer. */
		reset() {
			abandon();
			take = null;
			rerecords = 0;
			firstStartedAt = null;
			set({ kind: 'idle' });
		},
		dispose() {
			disposed = true;
			abandon();
		}
	};
}

export type Recorder = ReturnType<typeof createRecorder>;

/** The level meter is a help only: without it the recording goes on. */
function openMeter(): Meter | null {
	if (typeof AudioContext === 'undefined') return null;
	let ctx: AudioContext;
	try {
		ctx = new AudioContext();
	} catch {
		return null;
	}
	const resume = () => void ctx.resume().catch(() => {});
	resume();
	let analyser: AnalyserNode | null = null;
	const data = new Uint8Array(2048);
	return {
		listen(stream) {
			try {
				const node = ctx.createAnalyser();
				node.fftSize = data.length;
				ctx.createMediaStreamSource(stream as MediaStream).connect(node);
				analyser = node;
				// The permission prompt can have suspended it.
				resume();
			} catch {
				// No level: the recording goes on.
			}
		},
		level() {
			// A suspended context reads as silence, which would blame the microphone.
			if (!analyser || ctx.state !== 'running') return null;
			analyser.getByteTimeDomainData(data);
			let sum = 0;
			for (const v of data) sum += ((v - 128) / 128) ** 2;
			return Math.min(1, Math.sqrt(sum / data.length) * 4);
		},
		close: () => void ctx.close().catch(() => {})
	};
}

/** Real browser dependencies; `null` when this browser cannot record. */
export function browserRecorderDeps(upload: RecorderDeps['upload']): RecorderDeps | null {
	if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
	return {
		getUserMedia: () => navigator.mediaDevices.getUserMedia({ audio: true }),
		createRecorder: (stream, options) => new MediaRecorder(stream as MediaStream, options),
		isTypeSupported: (type) => MediaRecorder.isTypeSupported(type),
		webkit: isWebKit(navigator.userAgent),
		openMeter,
		upload,
		now: () => performance.now()
	};
}
