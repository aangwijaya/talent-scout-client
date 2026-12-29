<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Loader from '@lucide/svelte/icons/loader';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Mic from '@lucide/svelte/icons/mic';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import SkipBack from '@lucide/svelte/icons/skip-back';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import { tick } from 'svelte';
	import { scrollToElement } from '$lib/scroll';
	import type { RecruiterMessage, Score, Topic } from '$lib/server/api/types';
	import { formatClock } from '$lib/voice/answer';
	import AnswerPlayer from './AnswerPlayer.svelte';
	import { entryLine } from './authenticity';
	import {
		answerNumbers,
		evidenceByMessage,
		groupByTopic,
		highlight,
		speakerLabel
	} from './review';
	import { answerMode, isSpoken, LOADING_RECORDING } from './voice-review';

	type Props = {
		messages: readonly RecruiterMessage[];
		topics: readonly Topic[];
		scores: readonly Score[];
		applicantName: string;
		/** The answer and quote a "Jump to answer" link pointed at, until "Back to score". */
		pointed: { messageId: string; quote: string } | null;
		onback: () => void;
		/** The BFF route that streams a spoken answer's recording. */
		audioSrc: (messageId: string) => string;
	};

	let { messages, topics, scores, applicantName, pointed, onback, audioSrc }: Props = $props();

	const groups = $derived(groupByTopic(messages, topics));
	const quotes = $derived(evidenceByMessage(scores));
	const numbers = $derived(answerNumbers(messages));
	let deleted = $state<string[]>([]);
	const recordings = $derived(
		messages.filter(
			({ id, role, audio }) =>
				role === 'applicant' && audio?.status === 'available' && !deleted.includes(id)
		)
	);

	let transcript: HTMLElement;
	let controls = $state<HTMLElement>();
	let status = $state<HTMLElement>();
	let request = $state.raw<{ id: string; media: HTMLAudioElement } | null>(null);
	let playingId = $state<string | null>(null);
	let loading = $state(false);
	let selectedId = $state<string | null>(null);
	let finished = $state(false);
	let blocked = $state(false);
	let failed = $state<string[]>([]);
	let skipped = $state('');
	const index = $derived(recordings.findIndex(({ id }) => id === selectedId));
	const previous = $derived(
		recordings.slice(0, Math.max(0, index)).findLast(({ id }) => !failed.includes(id))
	);
	const next = $derived(recordings.slice(index + 1).find(({ id }) => !failed.includes(id)));

	// Leaving pauses the audio, which rejects a pending play(): that is not a failed recording.
	$effect(() => stop);

	function stop() {
		const media = request?.media;
		request = null;
		media?.pause();
		playingId = null;
		loading = false;
	}

	function start(id: string, media: HTMLAudioElement) {
		stop();
		const attempt = { id, media };
		request = attempt;
		blocked = false;
		loading = true;
		if (media.error) media.load();
		void media.play().catch((error: unknown) => {
			if (request !== attempt) return;
			if (error instanceof DOMException && error.name === 'NotAllowedError') {
				stop();
				blocked = true;
				void showReason();
			} else {
				failedRecording(id);
			}
		});
	}

	function queue(id: string, restart = false) {
		const media = transcript.querySelector<HTMLAudioElement>(`#${CSS.escape(id)} audio`);
		if (!media) return;
		selectedId = id;
		finished = false;
		if (restart && media.currentTime) media.currentTime = 0;
		start(id, media);
	}

	function toggleSequence() {
		if (selectedId && (loading || playingId === selectedId)) {
			stop();
		} else if (index !== -1 && !finished) {
			queue(recordings[index].id);
		} else if (recordings[0]) {
			skipped = '';
			failed = [];
			queue(recordings[0].id, true);
		}
	}

	function toggleAnswer(id: string, media: HTMLAudioElement) {
		selectedId = null;
		blocked = false;
		skipped = '';
		if (request?.media === media && (loading || !media.paused)) stop();
		else start(id, media);
	}

	function followPlayback(id: string, media: HTMLAudioElement) {
		if (request?.id !== id) {
			// A media key or headset button started it: follow it like one started on the page.
			if (media.paused) return false;
			stop();
			request = { id, media };
			if (id !== selectedId) selectedId = null;
			finished = false;
			blocked = false;
		}
		return true;
	}

	function waiting(id: string, media: HTMLAudioElement) {
		if (!followPlayback(id, media)) return;
		playingId = null;
		loading = true;
	}

	function playing(id: string, value: boolean, media: HTMLAudioElement) {
		if (value ? !followPlayback(id, media) : request?.id !== id) return;
		playingId = value ? id : null;
		loading = false;
		if (value && failed.includes(id)) failed = failed.filter((item) => item !== id);
	}

	function advance(id: string) {
		stop();
		if (id !== selectedId) return;
		const following = recordings.slice(index + 1).find((item) => !failed.includes(item.id));
		if (following) queue(following.id, true);
		else finished = true;
	}

	function failedRecording(id: string) {
		if (request?.id !== id) return;
		failed = [...failed, id];
		skipped = `Couldn't play answer ${numbers.get(id)}.`;
		advance(id);
		void showReason();
	}

	/** On a small phone the decision bar covers the reason; leave a reader further down alone. */
	async function showReason() {
		await tick();
		const box = controls?.getBoundingClientRect();
		if (status && box && box.bottom > 0 && box.top < window.innerHeight) {
			scrollToElement(status, { block: 'nearest' });
		}
	}

	/** "Spoken · English", "Typed · Chose to type"; the length only when no player shows it. */
	function modeText(message: RecruiterMessage): string {
		const mode = answerMode(message);
		const { audio } = message;
		return [
			mode?.kind === 'spoken' ? 'Spoken' : 'Typed',
			mode?.caption,
			audio && audio.status !== 'available' && formatClock(audio.duration_ms)
		]
			.filter(Boolean)
			.join(' · ');
	}

	const BUBBLE =
		'max-w-full scroll-mt-20 px-3.5 py-[13px] text-base leading-[1.52] outline-offset-3 lg:px-5 lg:py-[17px] lg:text-[17px]';
	const BY_LINE = 'flex max-w-full flex-wrap items-center gap-x-2 text-body-sm text-swiss-muted';
	const CONTROL =
		'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-swiss-line bg-swiss-card px-3 font-bold text-swiss-ink enabled:hover:bg-swiss-highlight disabled:opacity-50';
</script>

<svelte:window onpagehide={stop} />

{#snippet answerText(message: RecruiterMessage)}
	{#each highlight(message.content, quotes.get(message.id) ?? []) as segment, i (i)}
		{#if segment.quoted}<mark
				class={[
					'bg-swiss-highlight box-decoration-clone px-0.5 text-swiss-ink',
					pointed?.messageId === message.id &&
						segment.text.includes(pointed.quote) &&
						'underline decoration-2 underline-offset-3'
				]}>{segment.text}</mark
			>{:else}{segment.text}{/if}
	{/each}
{/snippet}

<section
	bind:this={transcript}
	class="flex flex-col gap-[18px]"
	aria-labelledby="transcript-heading"
>
	<div
		class={[
			'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
			!recordings.length && 'max-lg:contents'
		]}
	>
		<h2
			id="transcript-heading"
			class="text-[27px] leading-tight font-extrabold tracking-[-0.04em] text-swiss-ink max-lg:sr-only"
		>
			Transcript
		</h2>
		{#if recordings.length}
			<div
				bind:this={controls}
				role="group"
				aria-label="Recorded answers"
				class="flex flex-wrap items-center gap-2"
			>
				{#if index !== -1}
					<button
						type="button"
						class={CONTROL}
						aria-label="Previous recording"
						disabled={!previous}
						onclick={() => previous && queue(previous.id, true)}
						><SkipBack size={16} aria-hidden="true" /></button
					>
				{/if}
				<button
					type="button"
					class={CONTROL}
					onclick={toggleSequence}
					aria-label={selectedId && loading ? 'Cancel loading recording' : undefined}
				>
					{#if selectedId && loading}
						<Loader size={16} aria-hidden="true" class="motion-safe:animate-spin" />
						{LOADING_RECORDING}
					{:else if selectedId && playingId === selectedId}
						<Pause size={16} aria-hidden="true" /> Pause
					{:else}
						<Play size={16} aria-hidden="true" />
						{index === -1 || finished ? 'Play recorded answers' : `Play recording ${index + 1}`}
					{/if}
				</button>
				{#if index !== -1}
					<button
						type="button"
						class={CONTROL}
						aria-label="Next recording"
						disabled={!next}
						onclick={() => next && queue(next.id, true)}
						><SkipForward size={16} aria-hidden="true" /></button
					>
					<span class="text-body-sm font-bold text-swiss-muted tabular-nums" role="status">
						{index + 1} of {recordings.length}
					</span>
				{/if}
			</div>
		{/if}
	</div>
	{#if skipped || blocked}
		<p
			bind:this={status}
			class="scroll-mb-[calc(86px+env(safe-area-inset-bottom))] text-body-sm font-semibold text-swiss-ink"
			role="status"
		>
			{skipped}
			{#if blocked}Press play to continue listening.{/if}
		</p>
	{/if}
	{#if !messages.length}
		<p class="text-swiss-muted">Transcript unavailable.</p>
	{/if}

	{#each groups as group, index (index)}
		{#if group.topic}
			<div class="mt-2 flex items-center gap-3">
				<h3 class="min-w-0 text-body-sm font-bold text-swiss-muted">{group.topic.title}</h3>
				<span class="h-px min-w-4 flex-1 bg-swiss-line" aria-hidden="true"></span>
			</div>
		{/if}
		{#each group.messages as message (message.id)}
			{@const speaker = speakerLabel(message, applicantName)}
			{@const isPointed = pointed?.messageId === message.id}
			{#if message.role === 'applicant'}
				{@const spoken = isSpoken(message)}
				{@const line = spoken ? null : entryLine(message.entry)}
				<div class="flex w-[94%] flex-col items-end gap-1.5 self-end lg:w-[88%]">
					<p class={[BY_LINE, 'justify-end']}>
						<span class="min-w-0 font-bold text-swiss-ink">{speaker.name}</span>
						<span data-mode={spoken ? 'spoken' : 'typed'}>{modeText(message)}</span>
						{#if spoken}<Mic size={15} aria-hidden="true" class="text-swiss-stroke" />{/if}
						{#if playingId === message.id}
							<span class="rounded-full bg-swiss-highlight px-2 font-bold text-swiss-ink"
								>Playing</span
							>
						{/if}
					</p>
					<div
						id={message.id}
						tabindex="-1"
						data-pointed={isPointed ? '' : undefined}
						data-playing={playingId === message.id ? '' : undefined}
						class={[
							BUBBLE,
							'review-dark rounded-[16px_2px_16px_16px] bg-swiss-ink text-swiss-card',
							message.audio && 'w-full',
							isPointed && 'outline-2 outline-orchid',
							playingId === message.id && 'ring-2 ring-swiss-highlight'
						]}
					>
						{#if message.audio}
							<AnswerPlayer
								src={audioSrc(message.id)}
								audio={message.audio}
								number={numbers.get(message.id) ?? 0}
								playback={request?.id === message.id && loading
									? 'loading'
									: playingId === message.id
										? 'playing'
										: 'idle'}
								ontoggle={(media) => toggleAnswer(message.id, media)}
								onwaiting={(media) => waiting(message.id, media)}
								onplaying={(value, media) => playing(message.id, value, media)}
								onfinish={() => request?.id === message.id && advance(message.id)}
								onfailure={() => failedRecording(message.id)}
								ondeleted={() => (deleted = [...deleted, message.id])}
							/>
						{/if}
						<p class="whitespace-pre-line">{@render answerText(message)}</p>
					</div>
					{#if line}
						<p class={['text-right text-body-sm', line.pasted ? 'font-bold' : 'text-swiss-muted']}>
							{line.text}
						</p>
					{/if}
					{#if isPointed}
						<button
							type="button"
							onclick={onback}
							class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-body-sm font-bold text-swiss-brand hover:underline"
						>
							<ArrowLeft size={16} aria-hidden="true" />Back to score
						</button>
					{/if}
				</div>
			{:else}
				<div class="flex w-[94%] flex-col items-start gap-1.5 not-first:mt-1 lg:w-[88%]">
					<p class={BY_LINE}>
						<span class="inline-flex items-center gap-1.5 font-bold text-swiss-ink">
							{#if message.role === 'assistant'}
								<MessageSquare size={15} aria-hidden="true" class="text-swiss-stroke" />
							{/if}
							{speaker.name}
						</span>
						{#if speaker.kind}<span>{speaker.kind}</span>{/if}
					</p>
					<div
						id={message.id}
						tabindex="-1"
						data-pointed={isPointed ? '' : undefined}
						class={[
							BUBBLE,
							'rounded-[2px_16px_16px_16px] border border-swiss-line bg-swiss-card text-swiss-ink',
							isPointed && 'outline-2 outline-orchid'
						]}
					>
						<p class="whitespace-pre-line">{message.content}</p>
					</div>
					{#if isPointed}
						<button
							type="button"
							onclick={onback}
							class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-body-sm font-bold text-swiss-brand hover:underline"
						>
							<ArrowLeft size={16} aria-hidden="true" />Back to score
						</button>
					{/if}
				</div>
			{/if}
		{/each}
	{/each}
</section>
