<script lang="ts">
	import type { Fluency } from '$lib/server/api/types';
	import AdvisoryCard from './AdvisoryCard.svelte';
	import { FLUENCY_ADVISORY, FLUENCY_UNAVAILABLE, fluencyView } from './voice-review';

	/** `null` renders the "Not available" card; the page leaves the card out when it doesn't apply. */
	type Props = { fluency: Fluency | null };

	let { fluency }: Props = $props();

	const view = $derived(fluency ? fluencyView(fluency) : null);
</script>

<AdvisoryCard
	id="spoken-english"
	title="Spoken English"
	headingId="fluency-heading"
	level={view ? undefined : 'Not available'}
>
	{#if fluency && view}
		<p>{fluency.summary}</p>
		<dl class="grid grid-cols-2 gap-px border border-swiss-line bg-swiss-line">
			{#each view.metrics as metric (metric.label)}
				<div class="flex flex-col bg-swiss-card px-3.5 py-2.5">
					<dt class="text-body-sm text-swiss-muted">{metric.label}</dt>
					<dd class="text-[21px] leading-tight font-bold tabular-nums">{metric.value}</dd>
				</div>
			{/each}
		</dl>
		<p class="text-body-sm text-swiss-muted">{view.counts}</p>
		<p class="text-body-sm text-swiss-muted">{FLUENCY_ADVISORY}</p>
	{:else}
		<p>{FLUENCY_UNAVAILABLE}</p>
	{/if}
</AdvisoryCard>
