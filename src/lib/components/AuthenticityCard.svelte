<script lang="ts">
	import type { Authenticity, RecruiterMessage } from '$lib/server/api/types';
	import AdvisoryCard from './AdvisoryCard.svelte';
	import { AUTHENTICITY_ADVISORY, authenticityView } from './authenticity';

	type Props = { authenticity: Authenticity | null; messages: readonly RecruiterMessage[] };

	let { authenticity, messages }: Props = $props();

	const view = $derived(authenticityView(authenticity, messages));
</script>

<AdvisoryCard
	id="authenticity"
	title="Answer authenticity"
	headingId="authenticity-heading"
	level={view.label}
>
	<p>{view.summary}</p>
	{#if view.reasons.length > 0}
		<ul class="flex list-disc flex-col gap-1 pl-5">
			{#each view.reasons as reason, i (i)}<li>{reason}</li>{/each}
		</ul>
	{/if}
	<p class="text-body-sm text-swiss-muted">
		{view.checked ? `${AUTHENTICITY_ADVISORY} ${view.checked}` : AUTHENTICITY_ADVISORY}
	</p>
</AdvisoryCard>
