<script lang="ts">
	import type { NodeId } from '$lib/server/api/types';
	import ReplayStage from '../ReplayStage.svelte';
	import { MISMATCH, SAMPLE, VERIFIED, sampleLines, sampleSteps } from './sample-replay';

	const STEP_MS = 4200;

	let position = $state(MISMATCH);
	let playing = $state(false);
	let selected = $state<NodeId | null>(null);
	let root: HTMLElement;

	const shown = $derived(SAMPLE.slice(0, position));
	const current = $derived(SAMPLE[position - 1].step);

	function seek(to: number) {
		position = to;
		selected = null;
	}

	function toggle() {
		if (!playing) seek(position >= SAMPLE.length ? 1 : position);
		playing = !playing;
	}

	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			seek(Math.min(position + 1, SAMPLE.length));
			if (position >= SAMPLE.length) playing = false;
		}, STEP_MS);
		return () => clearInterval(timer);
	});

	// Nobody is watching a hidden tab or a replay that scrolled away.
	$effect(() => {
		if (!playing || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) playing = false;
		});
		observer.observe(root);
		return () => observer.disconnect();
	});
</script>

<svelte:document
	onvisibilitychange={() => {
		if (document.hidden) playing = false;
	}}
/>

<div bind:this={root} data-run-panel>
	<ReplayStage
		title="Sample replay"
		playLabel={position === MISMATCH ? 'Play retry' : 'Play'}
		subtitle="Illustrative example"
		steps={sampleSteps(position)}
		lines={sampleLines(position)}
		moments={SAMPLE}
		{position}
		{current}
		{selected}
		{playing}
		onselect={(id) => {
			playing = false;
			selected = id;
		}}
		onseek={(to) => {
			playing = false;
			seek(to);
		}}
		ontoggle={toggle}
	>
		{#snippet sheet(id)}
			{@const at = shown.findLastIndex(({ step }) => step === id) + 1}
			<div class="mt-1.5 text-[16px] leading-[1.45]">
				{#if at === MISMATCH}
					<p>
						<del class="text-swiss-muted">40 million records</del> →
						<mark class="bg-lemon-zest">40 million rows</mark>
					</p>
				{:else if at === VERIFIED}
					<p><mark class="bg-lemon-zest">40 million rows</mark> · Exact match</p>
				{/if}
				<p>
					{at === MISMATCH && position === MISMATCH && !playing
						? 'The quote didn’t match. Watch the retry.'
						: at
							? SAMPLE[at - 1].detail
							: 'This step has not run yet in the sample.'}
				</p>
			</div>
		{/snippet}
	</ReplayStage>
	<p role="status" class="sr-only">
		{playing ? `${SAMPLE[position - 1].title}. ${SAMPLE[position - 1].detail}` : ''}
	</p>
</div>
