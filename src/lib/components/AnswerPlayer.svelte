<script lang="ts">
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import TimerOff from '@lucide/svelte/icons/timer-off';
	import { formatClock } from '$lib/voice/answer';
	import type { MessageAudio } from '$lib/server/api/types';
	import { RECORDING_NOTES, recordingFailure } from './voice-review';

	type Props = {
		/** The BFF audio route; the browser never sees the API URL. */
		src: string;
		audio: MessageAudio;
		/** 1-based position among the applicant's answers, for the control labels. */
		number: number;
		ontoggle?: (element: HTMLAudioElement) => void;
		onplaying?: (playing: boolean, element: HTMLAudioElement) => void;
		onfinish?: () => void;
		onfailure?: () => void;
		ondeleted?: () => void;
	};

	let { src, audio, number, ontoggle, onplaying, onfinish, onfailure, ondeleted }: Props = $props();

	// It sits at the top of the dark answer bubble, with a hairline above the words.
	const STRIP = 'mb-3 border-b border-swiss-card/32 pb-3 leading-normal';

	let element = $state<HTMLAudioElement>();
	let playing = $state(false);
	let position = $state(0);
	let failure = $state<'deleted' | 'error' | null>(null);

	const total = $derived(audio.duration_ms);
	const gone = $derived(audio.status === 'deleted' || failure === 'deleted');
	const clock = $derived(`${formatClock(position)} / ${formatClock(total)}`);
	const spokenLength = $derived(durationWords(total));

	$effect(() => {
		const mounted = element;
		return () => mounted?.pause();
	});

	/** "1 minute 12 seconds" for the play label; empty when the length is unknown. */
	function durationWords(ms: number): string {
		const seconds = Math.round(ms / 1000);
		const unit = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : '');
		return [unit(Math.floor(seconds / 60), 'minute'), unit(seconds % 60, 'second')]
			.filter(Boolean)
			.join(' ');
	}

	function toggle() {
		if (!element) return;
		if (ontoggle) {
			ontoggle(element);
			return;
		}
		// A failed load also fires `error`, which explains the failure.
		if (element.paused) element.play().catch(() => {});
		else element.pause();
	}

	/** One recording at a time: starting this one pauses any other on the page. */
	function onplay() {
		failure = null;
		// In a sequence, a quick skip may have paused this one again before its event arrives.
		if (ontoggle && element?.paused) return;
		for (const other of document.querySelectorAll('audio')) if (other !== element) other.pause();
	}

	function setPlaying(value: boolean) {
		playing = value;
		if (element) onplaying?.(value, element);
	}

	async function onerror() {
		setPlaying(false);
		onfailure?.();
		failure = await recordingFailure(src, fetch);
		if (failure === 'deleted') ondeleted?.();
	}

	function seek(event: Event & { currentTarget: HTMLInputElement }) {
		position = Number(event.currentTarget.value) * 1000;
		if (element) element.currentTime = position / 1000;
	}
</script>

{#if gone || audio.status === 'not_stored'}
	<p class={[STRIP, 'flex items-center gap-2 text-body-sm']}>
		{#if gone}
			<TimerOff size={16} aria-hidden="true" class="shrink-0" />{RECORDING_NOTES.deleted}
		{:else}
			{RECORDING_NOTES.not_stored}
		{/if}
	</p>
{:else}
	<div class={STRIP}>
		<div class="flex items-center gap-3">
			<button
				type="button"
				onclick={toggle}
				aria-label="{playing ? 'Pause' : 'Play'} answer{spokenLength ? `, ${spokenLength}` : ''}"
				class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-swiss-card text-swiss-ink hover:bg-swiss-highlight"
			>
				{#if playing}<Pause size={18} aria-hidden="true" />{:else}<Play
						size={18}
						aria-hidden="true"
					/>{/if}
			</button>
			<input
				type="range"
				min="0"
				max={Math.max(1, Math.ceil(total / 1000))}
				step="1"
				value={Math.floor(position / 1000)}
				oninput={seek}
				aria-label="Answer {number} position"
				aria-valuetext="{formatClock(position)} of {formatClock(total)}"
				class="h-11 min-w-0 flex-1 cursor-pointer accent-swiss-highlight"
			/>
			<span class="shrink-0 text-body-sm tabular-nums">{clock}</span>
			<audio
				bind:this={element}
				{src}
				preload="none"
				{onplay}
				onplaying={() => setPlaying(true)}
				onpause={() => setPlaying(false)}
				onended={() => {
					setPlaying(false);
					position = 0;
					onfinish?.();
				}}
				ontimeupdate={() => (position = (element?.currentTime ?? 0) * 1000)}
				{onerror}
			></audio>
		</div>
		{#if failure === 'error'}
			<p role="status" class="mt-2 text-body-sm">{RECORDING_NOTES.error}</p>
		{/if}
	</div>
{/if}
