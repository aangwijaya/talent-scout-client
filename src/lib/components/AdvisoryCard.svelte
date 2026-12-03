<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { onMount, type Component, type Snippet } from 'svelte';

	type Props = {
		icon: Component;
		title: string;
		headingId: string;
		/** The short state shown in the strip on phones, e.g. "Possible concern". */
		short: string;
		class?: string;
		children: Snippet;
	};

	let { icon: Icon, title, headingId, short, class: className, children }: Props = $props();

	// Open in the server render (the desktop column). Once hydrated it follows the viewport, open
	// at 1024px and wider, until the recruiter toggles it.
	let open = $state(true);
	let toggled = false;
	onMount(() => {
		const wide = matchMedia('(min-width: 1024px)');
		const follow = () => {
			if (!toggled) open = wide.matches;
		};
		follow();
		wide.onchange = follow;
		return () => (wide.onchange = null);
	});
</script>

<section
	aria-labelledby={headingId}
	class={['overflow-hidden rounded-panel border bg-card shadow-card', className]}
>
	<details bind:open class="group">
		<summary
			onclick={() => (toggled = true)}
			class="flex cursor-pointer list-none items-center gap-2 bg-ai-tint px-4.5 py-3 outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset touch:min-h-11 [&::-webkit-details-marker]:hidden"
		>
			<Icon size={16} aria-hidden="true" class="shrink-0 text-ai-text" />
			<!-- Not a heading: <summary> is a button, which hides a heading role from screen readers. -->
			<span id={headingId} class="min-w-0 flex-1 text-base font-bold text-ink">{title}</span>
			<span class="text-caption font-semibold text-ai-text max-lg:hidden">
				Advisory · doesn’t change the score
			</span>
			<span class="text-caption font-semibold text-ai-text lg:hidden">{short}</span>
			<ChevronDown
				size={16}
				aria-hidden="true"
				class="shrink-0 text-ai-text group-open:rotate-180 lg:hidden"
			/>
		</summary>
		<div class="flex flex-col gap-2.5 p-4">{@render children()}</div>
	</details>
</section>
