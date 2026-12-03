<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Minus from '@lucide/svelte/icons/minus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { Authenticity } from '$lib/server/api/types';
	import AdvisoryCard from './AdvisoryCard.svelte';
	import { AUTHENTICITY_ADVISORY, authenticityView, type AuthenticityTone } from './authenticity';

	type Props = { authenticity: Authenticity | null };

	let { authenticity }: Props = $props();

	const view = $derived(authenticityView(authenticity));

	const TONES: Record<AuthenticityTone, string> = {
		likely: 'text-warning-text',
		possible: 'text-ink',
		none: 'text-success-text',
		unassessed: 'text-muted'
	};
	const ICONS = { likely: TriangleAlert, possible: CircleAlert, none: Check, unassessed: Minus };
	const Icon = $derived(ICONS[view.tone]);
</script>

<AdvisoryCard
	icon={Sparkles}
	title="Answer authenticity"
	headingId="authenticity-heading"
	short={view.label}
	class={view.tone === 'likely' ? 'border-warning' : 'border-line'}
>
	<p class={['flex items-center gap-1.5 text-base font-bold', TONES[view.tone]]}>
		<Icon size={16} aria-hidden="true" class="shrink-0" />{view.label}
	</p>
	<p class="text-body-sm text-muted">{view.summary}</p>
	{#if view.reasons.length > 0}
		<ul class="flex list-disc flex-col gap-1 pl-5 text-body-sm text-ink">
			{#each view.reasons as reason, i (i)}<li>{reason}</li>{/each}
		</ul>
	{/if}
	<p class="text-caption text-helper">
		{view.checked ? `${AUTHENTICITY_ADVISORY} ${view.checked}` : AUTHENTICITY_ADVISORY}
	</p>
</AdvisoryCard>
