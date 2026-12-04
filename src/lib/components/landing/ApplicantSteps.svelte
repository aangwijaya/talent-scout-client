<script lang="ts">
	import Check from '@lucide/svelte/icons/check';

	/** `stack`: three tilted cards beside the demo block (desktop); `strip`: a snap strip (phone). */
	let { layout }: { layout: 'stack' | 'strip' } = $props();

	const WAVE = Array.from({ length: 22 }, (_, i) => ({
		height: 8 + ((i * 7) % 5) * 5,
		delay: (i % 6) * 110
	}));
	const eyebrow = 'text-caption font-bold';
	const title = 'text-[17px] leading-tight font-extrabold text-ink';
</script>

{#snippet link()}
	<span class="self-start rounded-full bg-subtle px-3 py-1 font-mono text-body-sm text-ink"
		>/s/k7Qm2v</span
	>
{/snippet}

{#snippet wave()}
	<span class="flex h-8 items-center gap-1">
		{#each WAVE as bar, i (i)}
			<span
				data-wave
				class="w-1.5 rounded-full bg-ai-text motion-safe:animate-[landing-wave_1.1s_ease-in-out_infinite]"
				style:height="{bar.height}px"
				style:animation-delay="{bar.delay}ms"
			></span>
		{/each}
	</span>
{/snippet}

{#if layout === 'stack'}
	<div data-steps aria-hidden="true" class="relative h-[420px] w-[470px]">
		<div
			class="absolute top-0 left-0 flex w-[300px] -rotate-5 flex-col gap-2.5 rounded-panel bg-card p-5 shadow-card-strong"
		>
			<span class="{eyebrow} text-muted">Step 1</span>
			<span class={title}>Your interview link</span>
			{@render link()}
			<span
				class="flex h-9 items-center self-start rounded-full bg-brand-strong px-4 text-body-sm font-semibold text-card"
				>Start interview</span
			>
		</div>
		<div
			class="absolute top-[150px] left-[110px] flex w-[340px] rotate-[2.5deg] flex-col gap-2 rounded-panel border border-ai bg-ai-tint p-5 shadow-card-strong motion-safe:animate-[landing-float_6s_ease-in-out_infinite]"
		>
			<span class="flex items-center justify-between">
				<span class="{eyebrow} text-ai-text">Step 2, by voice</span>
				<span class="font-mono text-body-sm text-ink">06:42</span>
			</span>
			<span class={title}>Answering question 3 of 6</span>
			{@render wave()}
		</div>
		<div
			class="absolute top-[350px] left-[40px] flex -rotate-[1.5deg] items-center gap-2 rounded-full bg-card px-4 py-2.5 text-body-sm font-bold text-success-text shadow-card-strong"
		>
			<Check size={16} />Step 3: a person reviews it
		</div>
	</div>
{:else}
	<div
		data-steps
		aria-hidden="true"
		class="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-10 sm:scroll-px-10 sm:px-10"
	>
		<div class="flex w-[236px] shrink-0 snap-start flex-col gap-2 rounded-panel bg-card p-4">
			<span class="{eyebrow} text-muted">Step 1</span>
			<span class={title}>Your interview link</span>
			{@render link()}
		</div>
		<div
			class="flex w-[236px] shrink-0 snap-start flex-col gap-2 rounded-panel border border-ai bg-ai-tint p-4"
		>
			<span class="{eyebrow} text-ai-text">Step 2, by voice</span>
			<span class={title}>Answering question 3 of 6</span>
			{@render wave()}
		</div>
		<div
			class="flex w-[236px] shrink-0 snap-start flex-col gap-2 rounded-panel bg-success-tint p-4"
		>
			<span class="{eyebrow} text-success-text">Step 3</span>
			<span class={title}>A person reviews it</span>
			<span class="text-body-sm text-body">The AI never shortlists, rejects or emails you.</span>
		</div>
	</div>
{/if}
