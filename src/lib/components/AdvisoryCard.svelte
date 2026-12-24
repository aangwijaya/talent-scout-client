<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { Snippet } from 'svelte';

	type Props = {
		/** The section's id, for the links in the page header. */
		id: string;
		title: string;
		headingId: string;
		/** The short state next to the title, e.g. "Possible concern". */
		level?: string;
		children: Snippet;
	};

	let { id, title, headingId, level, children }: Props = $props();
</script>

<section {id} aria-labelledby={headingId} class="scroll-mt-4">
	<details open>
		<summary>
			<!-- Not a heading: <summary> is a button, which hides a heading role from screen readers. -->
			<span id={headingId} class="min-w-0 flex-1">{title}</span>
			{#if level}<span class="text-right text-[15px] font-semibold text-swiss-ink">{level}</span
				>{/if}
			<ChevronDown size={18} aria-hidden="true" class="shrink-0" />
		</summary>
		<div class="review-body">{@render children()}</div>
	</details>
</section>
