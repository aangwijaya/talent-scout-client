<script lang="ts">
	import type { RubricCriterion, Score } from '$lib/server/api/types';
	import EvidenceQuote from './EvidenceQuote.svelte';
	import StatusBadge from './StatusBadge.svelte';
	import { weightLabel } from './review';

	const SEGMENTS = [1, 2, 3, 4, 5];
	const NEEDS_MANUAL =
		'The scorer couldn’t find enough in the answers to rate this. Read the transcript and decide yourself.';

	type Props = {
		criterion: RubricCriterion;
		/** Missing when the scorer produced nothing for this criterion; shown as needing review. */
		score: Score | undefined;
		onjump: (messageId: string) => void;
	};

	let { criterion, score, onjump }: Props = $props();

	const value = $derived(score?.status === 'valid' ? score.score : null);
</script>

<article
	class={[
		'flex flex-col gap-3 rounded-card border bg-card p-4 shadow-card',
		value === null ? 'border-warning' : 'border-line'
	]}
	aria-labelledby="criterion-{criterion.key}"
>
	<header class="flex items-start justify-between gap-3">
		<h3
			id="criterion-{criterion.key}"
			class="min-w-0 text-subheading font-bold [overflow-wrap:anywhere] text-ink"
		>
			{criterion.label}
		</h3>
		{#if value === null}
			<span role="img" class="font-mono text-subheading text-muted" aria-label="No score">—</span>
		{:else}
			<span
				role="img"
				class="font-mono text-subheading whitespace-nowrap text-ink"
				aria-label="{value} out of 5"
			>
				{value}/5
			</span>
		{/if}
	</header>

	{#if value === null}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<StatusBadge status="needs_manual" />
			<span class="text-caption text-helper">{weightLabel(criterion.weight)}</span>
		</div>
		<p class="text-body-sm text-body">{NEEDS_MANUAL}</p>
	{:else}
		<div class="flex items-center justify-between gap-3">
			<div class="flex gap-1" aria-hidden="true">
				{#each SEGMENTS as segment (segment)}
					<span class={['h-1.5 w-5.5 rounded-full', segment <= value ? 'bg-brand' : 'bg-line']}
					></span>
				{/each}
			</div>
			<span class="text-caption text-helper">{weightLabel(criterion.weight)}</span>
		</div>
	{/if}

	{#if score?.rationale}
		<p class="text-body-sm text-muted">{score.rationale}</p>
	{/if}

	{#each score?.evidence ?? [] as evidence, index (index)}
		<EvidenceQuote {evidence} {onjump} />
	{/each}
</article>
