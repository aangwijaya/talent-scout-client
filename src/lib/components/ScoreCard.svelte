<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { untrack } from 'svelte';
	import type { Evidence, RubricCriterion, Score } from '$lib/server/api/types';
	import EvidenceQuote from './EvidenceQuote.svelte';
	import { weightLabel } from './review';

	const SEGMENTS = [1, 2, 3, 4, 5];
	const NEEDS_REVIEW =
		'The scorer couldn’t find enough in the answers to rate this. Read the transcript and decide yourself.';

	type Props = {
		criterion: RubricCriterion;
		/** Missing when the scorer produced nothing for this criterion; shown as needing review. */
		score: Score | undefined;
		/** Whether the row starts open; the recruiter toggles it from there. */
		open?: boolean;
		/** 1-based position of each applicant answer, by message id. */
		answerNumbers: ReadonlyMap<string, number>;
		onjump: (evidence: Evidence, quoteId: string) => void;
	};

	let { criterion, score, open = false, answerNumbers, onjump }: Props = $props();

	// Bound, so refreshed data never resets the rows the recruiter opened or closed.
	let expanded = $state(untrack(() => open));

	const value = $derived(score?.status === 'valid' ? score.score : null);
</script>

<details id="criterion-{criterion.key}" bind:open={expanded}>
	<summary>
		<span class="min-w-0 flex-1">{criterion.label}</span>
		{#if value === null}
			<span class="shrink-0 bg-swiss-highlight px-1.5 text-[15px] text-swiss-ink">Needs review</span
			>
		{:else}
			<span class="shrink-0 text-base whitespace-nowrap text-swiss-ink">{value} / 5</span>
		{/if}
		<ChevronDown size={18} aria-hidden="true" class="shrink-0" />
	</summary>
	<div class="review-body">
		<div
			class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-body-sm text-swiss-muted"
		>
			{#if value !== null}
				<span class="flex w-[110px] gap-[5px]" aria-hidden="true">
					{#each SEGMENTS as segment (segment)}
						<span
							data-segment
							class={['h-1.5 flex-1', segment <= value ? 'bg-swiss-stroke' : 'bg-swiss-line']}
						></span>
					{/each}
				</span>
			{/if}
			<span>{weightLabel(criterion.weight)}</span>
		</div>
		{#if value === null}<p>{NEEDS_REVIEW}</p>{/if}
		{#if score?.rationale}<p>{score.rationale}</p>{/if}
		{#each score?.evidence ?? [] as evidence, index (index)}
			<EvidenceQuote
				{evidence}
				id="quote-{criterion.key}-{index}"
				answer={answerNumbers.get(evidence.message_id)}
				{onjump}
			/>
		{/each}
	</div>
</details>
