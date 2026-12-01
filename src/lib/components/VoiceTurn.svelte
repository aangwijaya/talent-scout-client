<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Ear from '@lucide/svelte/icons/ear';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Mic from '@lucide/svelte/icons/mic';
	import MicOff from '@lucide/svelte/icons/mic-off';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Check from '@lucide/svelte/icons/check';
	import Square from '@lucide/svelte/icons/square';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { FallbackReason, VoiceSession } from '$lib/server/api/types';
	import {
		canAnswerByVoice,
		formatClock,
		microphoneFailure,
		spokenEntry,
		typedEntry,
		type VoiceFailure
	} from '$lib/voice/answer';
	import {
		browserRecorderDeps,
		createRecorder,
		type Recorder,
		type RecorderState,
		type UploadResult
	} from '$lib/voice/recorder';
	import { createReader, type Reader } from '$lib/voice/speech';
	import AnswerBox from './AnswerBox.svelte';
	import Button from './Button.svelte';
	import type { EntryCounter } from './entry-counter';
	import InterviewerAvatar from './InterviewerAvatar.svelte';
	import Notice from './Notice.svelte';
	import TypingIndicator from './TypingIndicator.svelte';

	type Props = {
		voice: VoiceSession;
		/** The interviewer's current question: `id` changes with each new one. */
		question: { id: string; text: string; complete: boolean } | null;
		/** The page's chat lock: the AI owes a reply, a send is in flight, or time is up. */
		locked: boolean;
		reconnecting: boolean;
		typing: 'first' | 'next' | null;
		draft: string;
		entry: EntryCounter;
		uploadUrl: string;
		/** The page's `?/message` handler; this component only adds the `entry`. */
		submit: SubmitFunction;
		/** The form showing now, so the page can resend a held answer. */
		form?: HTMLFormElement;
		/** The session ended under an upload (410): the page reloads its data. */
		onended: () => void;
	};

	let {
		voice,
		question,
		locked,
		reconnecting,
		typing,
		draft = $bindable(),
		entry,
		uploadUrl,
		submit,
		form = $bindable(),
		onended
	}: Props = $props();

	const COPY = {
		interviewer: 'Interviewer',
		reading: 'Reading aloud…',
		stopReading: 'Reading aloud. Tap to stop.',
		replay: 'Replay question',
		tapToAnswer: 'Tap to answer',
		tapToStop: 'Tap to stop',
		startLabel: 'Start recording your answer',
		stopLabel: 'Stop recording',
		uploadingLabel: 'Transcribing your answer',
		autoStop: (limit: string) => `Stops by itself at ${limit}.`,
		budget: (left: string, total: string) => `Recording time left: ${left} of ${total}`,
		typeInstead: 'Type instead',
		transcribing: 'Transcribing your answer…',
		recordingStatus: 'Recording. Tap to stop.',
		reviewStatus: 'Transcript ready. Review it, then send.',
		heard: "What we heard (you can't edit it)",
		play: 'Play your recording',
		pause: 'Pause your recording',
		send: 'Send answer',
		rerecord: 'Re-record',
		tryAgain: 'Try again',
		textNote: 'Answering in text. The recruiter sees that this answer was typed.',
		byVoice: 'Answer by voice',
		waiting: 'Waiting for the next question…'
	};
	const BARS = 5;
	/** DESIGN.md §4: the recording budget shows only when less than 5 minutes are left. */
	const BUDGET_SHOWN_UNDER_MS = 5 * 60_000;
	/** Fixed bar heights for the review waveform; the take's real shape is not measured. */
	const WAVE = [6, 12, 18, 10, 16, 22, 14, 8, 18, 12, 20, 10, 14, 6, 12, 18, 8, 14, 20, 10];

	// svelte-ignore state_referenced_locally
	const initialReason: FallbackReason | null =
		voice.recording_consent === false ? 'declined_recording' : null;
	// svelte-ignore state_referenced_locally
	let usedMs = $state(voice.used_seconds * 1000);
	let textReason = $state<FallbackReason | null>(initialReason);
	let notice = $state<VoiceFailure | null>(null);
	// Raw: the stream must keep its identity across ticks, or the level meter restarts.
	let rec = $state.raw<RecorderState>({ kind: 'idle' });
	let reading = $state(false);
	let canRead = $state(false);
	let level = $state(0);
	let questionAt = 0;
	let spokenForm = $state<HTMLFormElement>();
	let typedForm = $state<HTMLFormElement>();
	let recorder: Recorder | null = null;
	let hasRecorder = $state(false);
	let reader: Reader | null = null;

	const leftMs = $derived(Math.max(0, voice.max_total_seconds * 1000 - usedMs));
	const budgetSpent = $derived(leftMs <= 0);
	const budgetShown = $derived(leftMs < BUDGET_SHOWN_UNDER_MS);
	const answerMs = $derived(voice.max_answer_seconds * 1000);
	// A spent budget blocks new recordings only: the take under review can still be sent.
	const inText = $derived(textReason !== null || (budgetSpent && rec.kind !== 'review'));
	const stream = $derived(rec.kind === 'recording' ? rec.stream : null);
	const reason = $derived<FallbackReason>(textReason ?? 'transcription_failed');
	const showByVoice = $derived(inText && hasRecorder && canAnswerByVoice(reason, budgetSpent));
	const status = $derived.by(() => {
		if (rec.kind === 'recording') return COPY.recordingStatus;
		if (rec.kind === 'uploading') return COPY.transcribing;
		if (rec.kind === 'review') return COPY.reviewStatus;
		return '';
	});

	$effect(() => {
		form = inText ? typedForm : spokenForm;
	});

	async function upload(blob: Blob, type: string): Promise<UploadResult> {
		const body = new FormData();
		body.set('audio', new File([blob], 'answer', { type }));
		const res = await fetch(uploadUrl, { method: 'POST', body });
		const json = await res.json().catch(() => null);
		if (res.ok) return { ok: true, upload: json };
		return { ok: false, status: res.status, code: json?.error?.code ?? null };
	}

	function onRecorder(next: RecorderState) {
		if (next.kind === 'review' && rec.kind !== 'review') {
			usedMs += next.upload.duration_ms;
		}
		rec = next;
		if (next.kind !== 'error') return;
		const { failure } = next;
		// The server's count wins: voice stays off for the rest of the session.
		if (failure.kind === 'budget') usedMs = voice.max_total_seconds * 1000;
		if (failure.next === 'reload') onended();
		else if (failure.next === 'text') toText(failure.fallback ?? 'chose_text', failure);
	}

	onMount(() => {
		const deps = browserRecorderDeps(upload);
		if (deps) {
			recorder = createRecorder(deps, {
				limitMs: () => Math.min(answerMs, leftMs),
				onChange: onRecorder
			});
			hasRecorder = true;
		} else if (!textReason) {
			toText('microphone_unavailable', microphoneFailure());
		}
		reader = createReader(
			'speechSynthesis' in window ? window.speechSynthesis : undefined,
			'SpeechSynthesisUtterance' in window ? window.SpeechSynthesisUtterance : undefined,
			(value) => (reading = value),
			() => (canRead = true)
		);
		canRead = reader.available;
	});
	onDestroy(() => {
		recorder?.dispose();
		reader?.stop();
	});

	// Each new question: a fresh answer, read aloud once it has fully arrived.
	let seen: string | null = null;
	$effect(() => {
		if (!question?.complete || question.id === seen) return;
		seen = question.id;
		questionAt = performance.now();
		recorder?.reset();
		reader?.read(question.id, question.text);
	});

	// A live level for the meter while recording; only a new stream needs a new AudioContext.
	$effect(() => {
		if (!stream || typeof AudioContext === 'undefined') return;
		let frame = 0;
		let ctx: AudioContext | null = null;
		try {
			ctx = new AudioContext();
			const analyser = ctx.createAnalyser();
			analyser.fftSize = 256;
			ctx.createMediaStreamSource(stream as MediaStream).connect(analyser);
			const data = new Uint8Array(analyser.fftSize);
			const loop = () => {
				analyser.getByteTimeDomainData(data);
				let sum = 0;
				for (const v of data) sum += ((v - 128) / 128) ** 2;
				level = Math.min(1, Math.sqrt(sum / data.length) * 4);
				frame = requestAnimationFrame(loop);
			};
			loop();
		} catch {
			level = 0;
		}
		return () => {
			cancelAnimationFrame(frame);
			void ctx?.close();
			level = 0;
		};
	});

	function toText(next: FallbackReason, failure: VoiceFailure | null = null) {
		reader?.stop();
		recorder?.reset();
		textReason = next;
		notice = failure;
	}

	function toVoice() {
		textReason = null;
		notice = null;
		recorder?.reset();
	}

	function onRecordButton() {
		reader?.stop();
		if (rec.kind === 'recording') void recorder?.stop();
		else void recorder?.start();
	}

	const spokenSubmit: SubmitFunction = (input) => {
		if (rec.kind !== 'review' || !recorder) return input.cancel();
		input.formData.set(
			'entry',
			JSON.stringify(
				spokenEntry({
					questionAt,
					firstRecordAt: recorder.firstStartedAt ?? questionAt,
					speakingMs: rec.speakingMs,
					rerecords: recorder.rerecords,
					sentAt: performance.now()
				})
			)
		);
		return submit(input);
	};

	const typedSubmit: SubmitFunction = (input) => {
		input.formData.set('entry', JSON.stringify(typedEntry(entry.snapshot(), reason)));
		return submit(input);
	};

	// The review player: one `<audio>` for the take under review.
	let audio = $state<HTMLAudioElement>();
	let playing = $state(false);
	let position = $state(0);
	const audioUrl = $derived(rec.kind === 'review' ? URL.createObjectURL(rec.blob) : null);
	$effect(() => {
		const url = audioUrl;
		return () => {
			if (url) URL.revokeObjectURL(url);
			playing = false;
			position = 0;
		};
	});
	const playLength = $derived(rec.kind === 'review' ? rec.speakingMs : 0);

	function togglePlay() {
		if (!audio) return;
		if (audio.paused) void audio.play();
		else audio.pause();
	}
</script>

{#snippet failureBox(failure: VoiceFailure)}
	<div
		role="alert"
		class={[
			'flex items-start gap-3 rounded-card border p-3 text-body-sm',
			failure.kind === 'no_speech' || failure.kind === 'too_long' || failure.kind === 'other'
				? 'border-warning bg-warning-tint text-warning-text'
				: failure.kind === 'transcription'
					? 'border-danger bg-danger-tint text-danger-text'
					: 'border-line bg-card text-muted'
		]}
	>
		{#if failure.kind === 'no_speech'}
			<Ear size={18} aria-hidden="true" class="mt-0.5 shrink-0" />
		{:else if failure.kind === 'transcription'}
			<CloudOff size={18} aria-hidden="true" class="mt-0.5 shrink-0" />
		{:else if failure.kind === 'microphone'}
			<MicOff size={18} aria-hidden="true" class="mt-0.5 shrink-0" />
		{:else}
			<TriangleAlert size={18} aria-hidden="true" class="mt-0.5 shrink-0" />
		{/if}
		<p class="min-w-0 flex-1">{failure.message}</p>
	</div>
{/snippet}

<p class="sr-only" aria-live="polite" data-testid="voice-status">{status}</p>
<!-- The question streams in chunks: announce it once, whole, keyed on its id. -->
<p class="sr-only" aria-live="polite" data-testid="question-announcer">
	{#if question?.complete}{#key question.id}{question.text}{/key}{/if}
</p>

<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6">
	<div class="mx-auto flex max-w-[640px] flex-col gap-3">
		{#if question}
			<div class="flex flex-col gap-3 rounded-panel border border-line bg-card p-4 shadow-card">
				<div class="flex items-center gap-2">
					<InterviewerAvatar />
					<p class="text-body-sm font-semibold text-muted">{COPY.interviewer}</p>
				</div>
				<p class="text-[19px] leading-snug font-semibold whitespace-pre-wrap text-ink">
					{question.text}
				</p>
				{#if question.complete && canRead}
					<button
						type="button"
						onclick={() => (reading ? reader?.stop() : reader?.speak(question.text))}
						aria-label={reading ? COPY.stopReading : COPY.replay}
						class="inline-flex h-10 items-center gap-2 self-start rounded-full border border-line bg-card px-4 text-body-sm font-semibold whitespace-nowrap text-ink outline-hidden hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 touch:h-11"
					>
						<Volume2 size={16} aria-hidden="true" class="shrink-0 text-brand-strong" />
						{reading ? COPY.reading : COPY.replay}
					</button>
				{/if}
			</div>
		{/if}
		{#if typing}
			<TypingIndicator first={typing === 'first'} />
		{:else if locked && !question?.complete}
			<p class="text-caption text-helper">{COPY.waiting}</p>
		{/if}

		{#if rec.kind === 'review' && !inText}
			{@const played = playLength ? Math.min(1, position / playLength) : 0}
			<div class="flex flex-col gap-3 rounded-panel border border-line bg-card p-4">
				<p class="flex items-center gap-1.5 text-body-sm font-semibold text-success-text">
					<Check size={16} aria-hidden="true" class="shrink-0" />{COPY.reviewStatus}
				</p>
				<div class="flex items-center gap-3">
					<button
						type="button"
						onclick={togglePlay}
						aria-label={playing ? COPY.pause : COPY.play}
						class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-wash text-brand-strong outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
					>
						{#if playing}<Pause size={18} aria-hidden="true" />{:else}<Play
								size={18}
								aria-hidden="true"
							/>{/if}
					</button>
					<div class="flex h-6 min-w-0 flex-1 items-center gap-[3px]" aria-hidden="true">
						{#each WAVE as height, i (i)}
							<span
								class={[
									'min-w-0 flex-1 rounded-full',
									i / WAVE.length < played ? 'bg-brand' : 'bg-line'
								]}
								style:height="{height}px"
							></span>
						{/each}
					</div>
					<span class="shrink-0 font-mono text-caption text-muted tabular-nums">
						{formatClock(position)} / {formatClock(playLength)}
					</span>
				</div>
				<audio
					bind:this={audio}
					src={audioUrl}
					onplay={() => (playing = true)}
					onpause={() => (playing = false)}
					onended={() => (playing = false)}
					ontimeupdate={() => (position = (audio?.currentTime ?? 0) * 1000)}
					preload="metadata"
				></audio>
				<div class="flex flex-col gap-1 border-t border-line pt-3">
					<p class="text-body-sm font-semibold text-muted">{COPY.heard}</p>
					<p class="text-base text-ink" data-testid="transcript">{rec.upload.transcript}</p>
				</div>
			</div>
		{/if}
	</div>
</div>

<div class="border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
	<div class="mx-auto flex max-w-[640px] flex-col gap-2">
		{#if inText}
			{#if notice}{@render failureBox(notice)}{/if}
			<Notice variant="neutral" icon={Keyboard}>{COPY.textNote}</Notice>
			<form
				bind:this={typedForm}
				method="POST"
				action="?/message"
				use:enhance={typedSubmit}
				class="flex flex-col gap-2"
			>
				<AnswerBox bind:value={draft} {locked} {reconnecting} {entry} stacked />
				<Button
					type="submit"
					variant="primary"
					size="lg"
					class="w-full whitespace-nowrap"
					disabled={locked || reconnecting || draft.trim().length === 0}
				>
					{COPY.send}
				</Button>
			</form>
			{#if showByVoice}
				<Button variant="ghost" class="self-center" onclick={toVoice}>
					<Mic size={16} aria-hidden="true" />{COPY.byVoice}
				</Button>
			{/if}
		{:else if rec.kind === 'review'}
			<form bind:this={spokenForm} method="POST" action="?/message" use:enhance={spokenSubmit}>
				<input type="hidden" name="audio_id" value={rec.upload.audio_id} />
				<Button
					type="submit"
					variant="primary"
					size="lg"
					class="w-full whitespace-nowrap"
					disabled={locked || reconnecting}
				>
					{COPY.send}
				</Button>
			</form>
			<div class="grid grid-cols-2 gap-2">
				<Button
					variant="neutral"
					class="h-11"
					disabled={locked || budgetSpent}
					onclick={() => recorder?.rerecord()}
				>
					<RefreshCw size={16} aria-hidden="true" />{COPY.rerecord}
				</Button>
				<Button variant="ghost" class="h-11" onclick={() => toText('chose_text')}>
					<Keyboard size={16} aria-hidden="true" />{COPY.typeInstead}
				</Button>
			</div>
		{:else}
			{#if rec.kind === 'error'}
				{@render failureBox(rec.failure)}
				{#if rec.failure.next === 'retry'}
					<Button
						variant="primary"
						size="lg"
						class="w-full whitespace-nowrap"
						onclick={() => recorder?.retry()}
					>
						{COPY.tryAgain}
					</Button>
					<Button
						variant="secondary"
						size="lg"
						class="w-full whitespace-nowrap"
						onclick={() =>
							toText(rec.kind === 'error' ? (rec.failure.fallback ?? 'chose_text') : 'chose_text')}
					>
						{COPY.typeInstead}
					</Button>
				{/if}
			{/if}
			{#if rec.kind !== 'error' || rec.failure.next === 'record'}
				<div class="flex flex-col items-center gap-2 py-2">
					{#if rec.kind === 'recording'}
						<div class="flex h-5 items-end gap-1" aria-hidden="true">
							{#each { length: BARS }, i (i)}
								<span
									class="w-1 rounded-full bg-danger transition-[height]"
									style:height="{Math.max(
										4,
										Math.min(20, level * 20 * (1 - Math.abs(i - 2) * 0.2))
									)}px"
								></span>
							{/each}
						</div>
						<p class="font-mono text-body-sm text-ink tabular-nums">
							<span class="text-danger-text" aria-hidden="true">●</span>
							{formatClock(rec.elapsedMs)} / {formatClock(rec.limitMs)}
						</p>
					{/if}
					<button
						type="button"
						onclick={onRecordButton}
						disabled={rec.kind === 'uploading' ||
							(locked && rec.kind !== 'recording') ||
							!hasRecorder}
						aria-label={rec.kind === 'recording'
							? COPY.stopLabel
							: rec.kind === 'uploading'
								? COPY.uploadingLabel
								: COPY.startLabel}
						class={[
							'flex size-16 items-center justify-center rounded-full text-card outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-line disabled:text-helper',
							rec.kind === 'recording'
								? 'bg-danger-text hover:shadow-hover'
								: 'bg-brand-strong hover:shadow-hover'
						]}
					>
						{#if rec.kind === 'recording'}
							<Square size={22} aria-hidden="true" fill="currentColor" />
						{:else}
							<Mic size={24} aria-hidden="true" />
						{/if}
					</button>
					<p class="text-body-sm font-medium text-ink">
						{rec.kind === 'recording'
							? COPY.tapToStop
							: rec.kind === 'uploading'
								? COPY.transcribing
								: COPY.tapToAnswer}
					</p>
					{#if rec.kind === 'recording'}
						<p class="text-caption text-helper">{COPY.autoStop(formatClock(rec.limitMs))}</p>
					{:else}
						{#if budgetShown}
							<p class="text-caption text-helper">
								{COPY.budget(formatClock(leftMs), formatClock(voice.max_total_seconds * 1000))}
							</p>
						{/if}
						{#if rec.kind !== 'uploading'}
							<Button variant="ghost" onclick={() => toText('chose_text')}>
								<Keyboard size={16} aria-hidden="true" />{COPY.typeInstead}
							</Button>
						{/if}
					{/if}
				</div>
			{/if}
		{/if}
	</div>
</div>
