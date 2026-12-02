<script lang="ts">
	import type { Snippet } from 'svelte';

	type Crumb = {
		label: string;
		/** A path built with `resolve()`; the last crumb usually has none and is the current page. */
		href?: string;
		/** Hide below 640px, e.g. the current page when the title already names it. */
		hideOnPhone?: boolean;
	};

	type Props = {
		title: string;
		crumbs?: Crumb[];
		/** One `muted` line under the title, e.g. "12 applicants · 3 ready to review · Open". */
		meta?: string;
		/** Status badges or chips on the title's line. */
		badges?: Snippet;
		actions?: Snippet;
		/** Rich content under the title, in place of `meta`: a meta line with mono parts, a links row. */
		details?: Snippet;
	};

	let { title, crumbs = [], meta, badges, actions, details }: Props = $props();
</script>

<header class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
	<div class="min-w-0">
		{#if crumbs.length}
			<nav aria-label="Breadcrumb" class="mb-1 text-body-sm">
				<ol class="flex flex-wrap items-center gap-x-2">
					{#each crumbs as crumb, i (i)}
						<li class={['flex min-w-0 items-center gap-x-2', crumb.hideOnPhone && 'max-sm:hidden']}>
							{#if i > 0}<span aria-hidden="true" class="text-muted">/</span>{/if}
							{#if crumb.href !== undefined}
								<!-- Callers pass resolve() output; the rule can't trace it through a prop. -->
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href={crumb.href}
									class="rounded-sm font-semibold text-brand-strong hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden"
									>{crumb.label}</a
								>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{:else}
								<span aria-current="page" class="truncate text-muted">{crumb.label}</span>
							{/if}
						</li>
					{/each}
				</ol>
			</nav>
		{/if}
		{#if badges}
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
				<h1 class="text-heading-sm font-extrabold [overflow-wrap:anywhere] text-ink">{title}</h1>
				{@render badges()}
			</div>
		{:else}
			<h1 class="text-heading-sm font-extrabold [overflow-wrap:anywhere] text-ink">{title}</h1>
		{/if}
		{#if meta}<p class="mt-1 text-body-sm text-muted">{meta}</p>{/if}
		{@render details?.()}
	</div>
	{#if actions}
		<div class="flex flex-wrap items-center gap-2 max-sm:w-full">{@render actions()}</div>
	{/if}
</header>
