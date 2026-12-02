<script lang="ts">
	import Info from '@lucide/svelte/icons/info';
	import Mic from '@lucide/svelte/icons/mic';
	import type { Fluency } from '$lib/server/api/types';
	import AdvisoryCard from './AdvisoryCard.svelte';
	import { FLUENCY_ADVISORY, FLUENCY_UNAVAILABLE, fluencyView } from './voice-review';

	/** `null` renders the "Not available" card; the page leaves the card out when it doesn't apply. */
	type Props = { fluency: Fluency | null };

	let { fluency }: Props = $props();

	const view = $derived(fluency ? fluencyView(fluency) : null);
</script>

<AdvisoryCard
	icon={Mic}
	title="Spoken English"
	headingId="fluency-heading"
	short={view ? 'Advisory' : 'Not available'}
	class="border-line"
>
	{#if fluency && view}
		<p class="text-body-sm text-body">{fluency.summary}</p>
		<dl class="grid grid-cols-2 gap-2">
			{#each view.metrics as metric (metric.label)}
				<div class="flex flex-col rounded-card bg-subtle px-3 py-2">
					<dt class="text-caption text-muted">{metric.label}</dt>
					<dd class="text-base font-semibold text-ink tabular-nums">{metric.value}</dd>
				</div>
			{/each}
		</dl>
		<p class="text-caption text-helper">{view.counts}</p>
		<p class="text-caption text-helper">{FLUENCY_ADVISORY}</p>
	{:else}
		<p class="text-body-sm font-semibold text-muted">Not available</p>
		<p class="flex items-start gap-2 text-body-sm text-muted">
			<Info size={16} aria-hidden="true" class="mt-0.5 shrink-0" />{FLUENCY_UNAVAILABLE}
		</p>
	{/if}
</AdvisoryCard>
