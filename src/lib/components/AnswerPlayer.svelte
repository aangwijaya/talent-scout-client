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
	};

	let { src, audio, number }: Props = $props();

	let element = $state<HTMLAudioElement>();
	let playing = $state(false);
	let position = $state(0);
	let failure = $state<'deleted' | 'error' | null>(null);

	const total = $derived(audio.duration_ms);
	const gone = $derived(audio.status === 'deleted' || failure === 'deleted');
	const clock = $derived(`${formatClock(position)} / ${formatClock(total)}`);

	function toggle() {
		if (!element) return;
		// A failed load also fires `error`, which explains the failure.
		if (element.paused) element.play().catch(() => {});
		else element.pause();
	}

	/** One recording at a time: starting this one pauses any other on the page. */
	function onplay() {
		playing = true;
		failure = null;
		for (const other of document.querySelectorAll('audio')) if (other !== element) other.pause();
	}

	async function onerror() {
		playing = false;
		failure = await recordingFailure(src, fetch);
	}

	function seek(event: Event & { currentTarget: HTMLInputElement }) {
		position = Number(event.currentTarget.value) * 1000;
		if (element) element.currentTime = position / 1000;
	}
</script>

{#if gone || audio.status === 'not_stored'}
	<p class="flex items-center gap-1.5 border-t border-line pt-2 text-caption text-helper">
		{#if gone}
			<TimerOff size={13} aria-hidden="true" class="shrink-0" />{RECORDING_NOTES.deleted}
		{:else}
			{RECORDING_NOTES.not_stored}
		{/if}
	</p>
{:else}
	<div class="flex flex-col gap-1 border-t border-line pt-2">
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={toggle}
				aria-label="{playing ? 'Pause' : 'Play'} answer {number}"
				class="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-body outline-hidden hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
			>
				{#if playing}<Pause size={14} aria-hidden="true" />{:else}<Play
						size={14}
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
				class="h-1 min-w-0 flex-1 cursor-pointer accent-brand-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
			/>
			<span class="shrink-0 font-mono text-caption text-helper tabular-nums">{clock}</span>
			<audio
				bind:this={element}
				{src}
				preload="none"
				{onplay}
				onpause={() => (playing = false)}
				onended={() => {
					playing = false;
					position = 0;
				}}
				ontimeupdate={() => (position = (element?.currentTime ?? 0) * 1000)}
				{onerror}
			></audio>
		</div>
		{#if failure === 'error'}
			<p role="status" class="text-caption text-helper">{RECORDING_NOTES.error}</p>
		{/if}
	</div>
{/if}
