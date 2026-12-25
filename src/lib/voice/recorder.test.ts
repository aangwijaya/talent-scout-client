import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioUpload } from './answer';
import {
	browserRecorderDeps,
	createRecorder,
	type RecorderDeps,
	type RecorderLike,
	type TrackLike,
	type UploadResult
} from './recorder';

/** `silentStop` is the iOS fault: `stop()` works, but neither last event ever comes. */
class FakeMediaRecorder implements RecorderLike {
	static last: FakeMediaRecorder | null = null;
	static silentStop = false;
	static lastChunk = 100;
	static writes: string | undefined;
	state: 'inactive' | 'recording' = 'inactive';
	timeslice: number | undefined;
	ondataavailable: ((event: BlobEvent) => void) | null = null;
	onstop: ((event: Event) => void) | null = null;
	onerror: ((event: Event) => void) | null = null;
	constructor(
		readonly stream: unknown,
		readonly options: { mimeType?: string; audioBitsPerSecond?: number }
	) {
		FakeMediaRecorder.last = this;
	}
	get mimeType() {
		return FakeMediaRecorder.writes ?? this.options.mimeType ?? '';
	}
	emit(size: number) {
		this.ondataavailable?.({ data: new Blob([new Uint8Array(size)]) } as BlobEvent);
	}
	start(timeslice?: number) {
		this.timeslice = timeslice;
		this.state = 'recording';
	}
	stop() {
		if (this.state === 'inactive') throw new DOMException('inactive', 'InvalidStateError');
		this.state = 'inactive';
		if (FakeMediaRecorder.silentStop) return;
		this.emit(FakeMediaRecorder.lastChunk);
		this.onstop?.(new Event('stop'));
	}
}

const UPLOAD: AudioUpload = {
	audio_id: 'a1',
	transcript: 'I built the checkout flow.',
	language: 'en',
	duration_ms: 3000,
	stored: true
};

let clock = 0;
const stopTrack = vi.fn();
const track: TrackLike = { stop: stopTrack, onended: null, onmute: null };
/** What the microphone hears: `null` when the level cannot be measured. */
let sound: number | null = 0.5;
const closeMeter = vi.fn();
const listen = vi.fn();

function setup(upload: RecorderDeps['upload'], limitMs = 120_000) {
	const deps: RecorderDeps = {
		getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })),
		createRecorder: (stream, options) => new FakeMediaRecorder(stream, options),
		isTypeSupported: (type) => type === 'audio/webm;codecs=opus',
		webkit: false,
		openMeter: vi.fn(() => ({ listen, level: () => sound, close: closeMeter })),
		upload: vi.fn(upload),
		now: () => clock
	};
	const states: string[] = [];
	const recorder = createRecorder(deps, {
		limitMs: () => limitMs,
		onChange: (s) => states.push(s.kind)
	});
	return { recorder, deps, states };
}

const ok = async (): Promise<UploadResult> => ({ ok: true, upload: UPLOAD });

beforeEach(() => {
	vi.useFakeTimers();
	clock = 0;
	FakeMediaRecorder.last = null;
	FakeMediaRecorder.silentStop = false;
	FakeMediaRecorder.lastChunk = 100;
	FakeMediaRecorder.writes = undefined;
	stopTrack.mockReset();
	closeMeter.mockReset();
	listen.mockReset();
	track.onended = null;
	track.onmute = null;
	sound = 0.5;
});
afterEach(() => vi.useRealTimers());

/** Lets the promises that are ready settle, without moving the clock. */
const flush = () => vi.advanceTimersByTimeAsync(0);

/** In steps, so every tick of the recorder sees its own time. */
function advance(ms: number) {
	for (let left = ms; left > 0; left -= 100) {
		clock += Math.min(100, left);
		vi.advanceTimersByTime(Math.min(100, left));
	}
}

describe('recorder', () => {
	it('goes idle → recording → uploading → review, with webm/opus at about 32 kbit/s', async () => {
		const { recorder, deps, states } = setup(ok);
		expect(recorder.state.kind).toBe('idle');
		await recorder.start();
		expect(recorder.state).toMatchObject({ kind: 'recording', elapsedMs: 0, limitMs: 120_000 });
		expect(FakeMediaRecorder.last?.options).toEqual({
			mimeType: 'audio/webm;codecs=opus',
			audioBitsPerSecond: 32_000
		});
		advance(42_000);
		expect(recorder.state).toMatchObject({ kind: 'recording', elapsedMs: 42_000 });
		await recorder.stop();
		expect([...new Set(states)]).toEqual(['recording', 'uploading', 'review']);
		expect(recorder.state).toMatchObject({ kind: 'review', upload: UPLOAD, speakingMs: 42_000 });
		expect(deps.upload).toHaveBeenCalledWith(
			expect.any(Blob),
			'audio/webm;codecs=opus',
			expect.any(AbortSignal)
		);
		expect(stopTrack).toHaveBeenCalled();
	});

	it('stops by itself at the limit and uploads', async () => {
		const { recorder, deps } = setup(ok, 120_000);
		await recorder.start();
		advance(119_000);
		expect(recorder.state.kind).toBe('recording');
		advance(1_000);
		await vi.waitFor(() => expect(recorder.state.kind).toBe('review'));
		expect(deps.upload).toHaveBeenCalledTimes(1);
		expect(recorder.state).toMatchObject({ speakingMs: 120_000 });
	});

	it('a blocked microphone is an error that switches to text', async () => {
		const { recorder, deps } = setup(ok);
		vi.mocked(deps.getUserMedia).mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
		await recorder.start();
		expect(recorder.state).toMatchObject({
			kind: 'error',
			failure: { kind: 'microphone', next: 'text', fallback: 'microphone_unavailable' }
		});
	});

	it('no speech is an error, and recording again works', async () => {
		const { recorder } = setup(async () => ({ ok: false, status: 422, code: 'no_speech' }));
		await recorder.start();
		advance(1_000);
		await recorder.stop();
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { kind: 'no_speech' } });
		await recorder.start();
		expect(recorder.state.kind).toBe('recording');
	});

	it('a failed transcription keeps the recording and retries the same blob', async () => {
		const results: UploadResult[] = [
			{ ok: false, status: 502, code: 'transcription_unavailable' },
			{ ok: true, upload: UPLOAD }
		];
		const { recorder, deps } = setup(async () => results.shift()!);
		await recorder.start();
		advance(2_000);
		await recorder.stop();
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { kind: 'transcription' } });
		await recorder.retry();
		expect(recorder.state.kind).toBe('review');
		const [first, second] = vi.mocked(deps.upload).mock.calls;
		expect(second[0]).toBe(first[0]);
	});

	it('a failed upload network call is a retryable error', async () => {
		const { recorder } = setup(async () => {
			throw new TypeError('network');
		});
		await recorder.start();
		await recorder.stop();
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { next: 'retry' } });
	});

	it('re-record discards the review, counts it, and records again; reset clears the count', async () => {
		const { recorder } = setup(ok);
		await recorder.start();
		clock = 500;
		await recorder.stop();
		await recorder.rerecord();
		expect(recorder.state.kind).toBe('recording');
		expect(recorder.rerecords).toBe(1);
		expect(recorder.firstStartedAt).toBe(0);
		await recorder.stop();
		recorder.reset();
		expect(recorder.state.kind).toBe('idle');
		expect(recorder.rerecords).toBe(0);
		expect(recorder.firstStartedAt).toBeNull();
	});

	it('ignores stop while not recording and start while uploading', async () => {
		let release: (r: UploadResult) => void = () => {};
		const { recorder, deps } = setup(() => new Promise((r) => (release = r)));
		await recorder.stop();
		expect(recorder.state.kind).toBe('idle');
		await recorder.start();
		const stopping = recorder.stop();
		expect(recorder.state.kind).toBe('uploading');
		await recorder.start();
		expect(deps.getUserMedia).toHaveBeenCalledTimes(1);
		await flush();
		release({ ok: true, upload: UPLOAD });
		await stopping;
		expect(recorder.state.kind).toBe('review');
	});

	it('dispose stops a running recording without uploading it', async () => {
		const { recorder, deps } = setup(ok);
		await recorder.start();
		recorder.dispose();
		expect(stopTrack).toHaveBeenCalled();
		advance(200_000);
		expect(deps.upload).not.toHaveBeenCalled();
	});
});

describe('a recorder that misbehaves like an iPhone', () => {
	const size = (deps: RecorderDeps) => vi.mocked(deps.upload).mock.calls[0][0].size;

	it('records in slices of one second', async () => {
		const { recorder } = setup(ok);
		await recorder.start();
		expect(FakeMediaRecorder.last?.timeslice).toBe(1000);
	});

	it('continues after 3 seconds with the slices it has when onstop never comes', async () => {
		FakeMediaRecorder.silentStop = true;
		const { recorder, deps } = setup(ok);
		await recorder.start();
		FakeMediaRecorder.last?.emit(300);
		advance(5_000);
		const stopping = recorder.stop();
		advance(2_900);
		await Promise.resolve();
		expect(deps.upload).not.toHaveBeenCalled();
		advance(100);
		await stopping;
		expect(size(deps)).toBe(300);
		// The wait is not part of the answer.
		expect(recorder.state).toMatchObject({ kind: 'review', speakingMs: 5_000 });
		expect(stopTrack).toHaveBeenCalled();
	});

	it('an onstop that comes after the limit does not stop the next recording', async () => {
		FakeMediaRecorder.silentStop = true;
		const { recorder } = setup(ok);
		await recorder.start();
		const old = FakeMediaRecorder.last;
		const stopping = recorder.stop();
		advance(3_000);
		await stopping;
		await recorder.start();
		old?.onstop?.(new Event('stop'));
		await flush();
		expect(recorder.state.kind).toBe('recording');
	});

	it('stops the tracks only after the recorder has stopped', async () => {
		FakeMediaRecorder.silentStop = true;
		const { recorder } = setup(ok);
		await recorder.start();
		const stopping = recorder.stop();
		expect(stopTrack).not.toHaveBeenCalled();
		FakeMediaRecorder.last?.emit(200);
		FakeMediaRecorder.last?.onstop?.(new Event('stop'));
		await stopping;
		expect(stopTrack).toHaveBeenCalled();
	});

	it('no data is an error that offers to record again, without an upload', async () => {
		FakeMediaRecorder.lastChunk = 0;
		const { recorder, deps } = setup(ok);
		await recorder.start();
		await recorder.stop();
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { next: 'record' } });
		expect(deps.upload).not.toHaveBeenCalled();
		await recorder.start();
		expect(recorder.state.kind).toBe('recording');
	});

	it('a recorder that cannot start frees the microphone and offers to record again', async () => {
		const { recorder, deps } = setup(ok);
		deps.createRecorder = () => {
			throw new DOMException('no', 'NotSupportedError');
		};
		await recorder.start();
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { next: 'record' } });
		expect(stopTrack).toHaveBeenCalled();
	});

	it.each(['onended', 'onmute'] as const)(
		'%s on the track stops the recording and keeps it',
		async (event) => {
			const { recorder, deps } = setup(ok);
			await recorder.start();
			FakeMediaRecorder.last?.emit(300);
			advance(4_000);
			track[event]?.(new Event('x'));
			await vi.waitFor(() => expect(recorder.state.kind).toBe('review'));
			expect(size(deps)).toBe(400);
			expect(recorder.state).toMatchObject({ interrupted: true, speakingMs: 4_000 });
		}
	);

	it('a recorder that stopped by itself is not waited for', async () => {
		const { recorder, deps } = setup(ok);
		await recorder.start();
		// The browser ends the recorder; no one called `recorder.stop()`.
		FakeMediaRecorder.last?.stop();
		await vi.waitFor(() => expect(recorder.state.kind).toBe('review'));
		expect(size(deps)).toBe(100);
		await recorder.stop();
		expect(deps.upload).toHaveBeenCalledTimes(1);
	});

	it('the blob has the type the recorder wrote, not the one it was asked for', async () => {
		FakeMediaRecorder.writes = 'audio/mp4';
		const { recorder, deps } = setup(ok);
		await recorder.start();
		await recorder.stop();
		const [blob, type] = vi.mocked(deps.upload).mock.calls[0];
		expect([blob.type, type]).toEqual(['audio/mp4', 'audio/mp4']);
	});
});

describe('a silent microphone', () => {
	it('is reported after 3 seconds while recording goes on, until sound arrives', async () => {
		sound = 0;
		const { recorder } = setup(ok);
		await recorder.start();
		advance(2_900);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: false });
		advance(200);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: true });
		sound = 0.5;
		advance(100);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: false });
		// A pause later in the answer is not a broken microphone.
		sound = 0;
		advance(10_000);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: false });
	});

	it('is not reported when the level cannot be measured', async () => {
		sound = null;
		const { recorder } = setup(ok);
		await recorder.start();
		advance(10_000);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: false });
	});
});

describe('the level meter', () => {
	it('opens in the tap, before the permission prompt is answered, then hears the stream', async () => {
		let allow: () => void = () => {};
		const stream = { getTracks: () => [track] };
		const { recorder, deps } = setup(ok);
		vi.mocked(deps.getUserMedia).mockImplementation(
			() => new Promise((r) => (allow = () => r(stream)))
		);
		const starting = recorder.start();
		expect(deps.openMeter).toHaveBeenCalledTimes(1);
		expect(listen).not.toHaveBeenCalled();
		allow();
		await starting;
		expect(listen).toHaveBeenCalledExactlyOnceWith(stream);
		expect(deps.openMeter).toHaveBeenCalledTimes(1);
		expect(closeMeter).not.toHaveBeenCalled();
	});

	it('closes when the microphone is blocked', async () => {
		const { recorder, deps } = setup(ok);
		vi.mocked(deps.getUserMedia).mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
		await recorder.start();
		expect(closeMeter).toHaveBeenCalledTimes(1);
	});

	it('closes when the recorder cannot start', async () => {
		const { recorder, deps } = setup(ok);
		deps.createRecorder = () => {
			throw new DOMException('no', 'NotSupportedError');
		};
		await recorder.start();
		expect(closeMeter).toHaveBeenCalledTimes(1);
	});
});

describe('leaving the page right after Stop', () => {
	it('frees the microphone and the meter at once, and keeps the whole recording', async () => {
		FakeMediaRecorder.silentStop = true;
		const { recorder, deps } = setup(ok);
		await recorder.start();
		FakeMediaRecorder.last?.emit(300);
		const stopping = recorder.stop();
		expect(stopTrack).not.toHaveBeenCalled();
		recorder.releaseMicrophone();
		expect(stopTrack).toHaveBeenCalledTimes(1);
		expect(closeMeter).toHaveBeenCalledTimes(1);
		// The recorder's last slice still counts.
		FakeMediaRecorder.last?.emit(50);
		FakeMediaRecorder.last?.onstop?.(new Event('stop'));
		await stopping;
		expect(vi.mocked(deps.upload).mock.calls[0][0].size).toBe(350);
		expect(recorder.state.kind).toBe('review');
		expect(closeMeter).toHaveBeenCalledTimes(1);
	});
});

describe('the real browser dependencies', () => {
	const IPHONE =
		'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
	const CHROME =
		'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
	const closeContext = vi.fn(async () => {});
	const newContext = vi.fn();
	let allow: () => void = () => {};

	function browser(userAgent: string) {
		closeContext.mockClear();
		newContext.mockClear();
		vi.stubGlobal('navigator', {
			userAgent,
			mediaDevices: {
				getUserMedia: () =>
					new Promise((resolve) => (allow = () => resolve({ getTracks: () => [track] })))
			}
		});
		vi.stubGlobal(
			'MediaRecorder',
			class extends FakeMediaRecorder {
				static isTypeSupported = () => true;
			}
		);
		vi.stubGlobal(
			'AudioContext',
			class {
				state = 'running';
				close = closeContext;
				constructor() {
					newContext();
				}
				resume = async () => {};
				createAnalyser = () => ({
					fftSize: 0,
					getByteTimeDomainData: (data: Uint8Array) => data.fill(128)
				});
				createMediaStreamSource = () => ({ connect() {} });
			}
		);
		const deps = browserRecorderDeps(ok);
		if (!deps) expect.unreachable('this browser can record');
		return createRecorder(
			{ ...deps, now: () => clock },
			{ limitMs: () => 120_000, onChange: () => {} }
		);
	}
	afterEach(() => vi.unstubAllGlobals());

	it.each([
		['an iPhone', IPHONE, 'audio/mp4'],
		['Chrome', CHROME, 'audio/webm;codecs=opus']
	])('%s records its own type, also when it supports every type', async (_, userAgent, type) => {
		const recorder = browser(userAgent);
		const starting = recorder.start();
		allow();
		await starting;
		expect(FakeMediaRecorder.last?.options.mimeType).toBe(type);
		recorder.dispose();
	});

	it('open the AudioContext in the tap, report silence, and close it at the end', async () => {
		const recorder = browser(IPHONE);
		const starting = recorder.start();
		expect(newContext).toHaveBeenCalledTimes(1);
		allow();
		await starting;
		advance(3_100);
		expect(recorder.state).toMatchObject({ kind: 'recording', silent: true });
		expect(closeContext).not.toHaveBeenCalled();
		await recorder.stop();
		expect(newContext).toHaveBeenCalledTimes(1);
		expect(closeContext).toHaveBeenCalledTimes(1);
	});
});

describe('an upload that hangs', () => {
	it('is cancelled after 45 seconds and retries the kept recording', async () => {
		let answer: (r: UploadResult) => void = () => {};
		const { recorder, deps } = setup(() => new Promise((r) => (answer = r)));
		await recorder.start();
		const stopping = recorder.stop();
		await flush();
		const [blob, , signal] = vi.mocked(deps.upload).mock.calls[0];
		advance(44_900);
		expect(signal.aborted).toBe(false);
		advance(100);
		await stopping;
		expect(signal.aborted).toBe(true);
		expect(recorder.state).toMatchObject({ kind: 'error', failure: { next: 'retry' } });

		answer({ ok: true, upload: UPLOAD });
		await flush();
		expect(recorder.state.kind).toBe('error');

		const retrying = recorder.retry();
		expect(vi.mocked(deps.upload).mock.calls[1][0]).toBe(blob);
		answer({ ok: true, upload: UPLOAD });
		await retrying;
		expect(recorder.state.kind).toBe('review');
	});
});

describe('leaving voice', () => {
	it('during an upload cancels it, and a late result does not come back', async () => {
		let answer: (r: UploadResult) => void = () => {};
		const { recorder, deps } = setup(() => new Promise((r) => (answer = r)));
		await recorder.start();
		const stopping = recorder.stop();
		await flush();
		recorder.reset();
		expect(vi.mocked(deps.upload).mock.calls[0][2].aborted).toBe(true);
		answer({ ok: true, upload: UPLOAD });
		await stopping;
		expect(recorder.state.kind).toBe('idle');
	});

	it('while the recorder is still stopping frees the microphone and uploads nothing', async () => {
		FakeMediaRecorder.silentStop = true;
		const { recorder, deps } = setup(ok);
		await recorder.start();
		FakeMediaRecorder.last?.emit(300);
		const stopping = recorder.stop();
		recorder.reset();
		expect(stopTrack).toHaveBeenCalled();
		expect(closeMeter).toHaveBeenCalledTimes(1);
		// A new take is not mixed up with the old one.
		await recorder.start();
		advance(3_000);
		await stopping;
		expect(recorder.state.kind).toBe('recording');
		expect(deps.upload).not.toHaveBeenCalled();
	});

	it('while recording frees the microphone and the meter', async () => {
		const { recorder, deps } = setup(ok);
		await recorder.start();
		recorder.reset();
		expect(FakeMediaRecorder.last?.state).toBe('inactive');
		expect(stopTrack).toHaveBeenCalled();
		expect(closeMeter).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(recorder.state.kind).toBe('idle');
		expect(deps.upload).not.toHaveBeenCalled();
	});

	it('during the permission prompt frees a microphone that is allowed later', async () => {
		let allow: () => void = () => {};
		const { recorder, deps } = setup(ok);
		vi.mocked(deps.getUserMedia).mockImplementation(
			() => new Promise((r) => (allow = () => r({ getTracks: () => [track] })))
		);
		const starting = recorder.start();
		void recorder.start();
		expect(deps.getUserMedia).toHaveBeenCalledTimes(1);
		recorder.reset();
		expect(closeMeter).toHaveBeenCalledTimes(1);
		allow();
		await starting;
		expect(stopTrack).toHaveBeenCalled();
		expect(recorder.state.kind).toBe('idle');
	});
});
