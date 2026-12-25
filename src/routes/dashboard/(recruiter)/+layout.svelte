<script lang="ts">
	import { navigating, page } from '$app/state';
	import { setContext, type Snippet } from 'svelte';
	import RecruiterNav from '$lib/components/RecruiterNav.svelte';
	import RouteSkeleton from './RouteSkeleton.svelte';
	import { skeletonFor } from './skeleton';

	let { children }: { children: Snippet } = $props();

	// Moving to another dashboard page: show a skeleton in its shape until the load returns. A
	// filter change on the same page is handled by the page itself, which keeps its header.
	const skeleton = $derived(skeletonFor(navigating.to?.route.id, page.route.id));

	const fullWidth = $derived(
		skeleton === 'run' ||
			(!skeleton && page.route.id === '/dashboard/(recruiter)/runs/[runId]' && !page.error)
	);

	const editor = $derived(
		skeleton === 'form' ||
			(!skeleton &&
				!page.error &&
				(page.route.id === '/dashboard/(recruiter)/jobs/new' ||
					page.route.id === '/dashboard/(recruiter)/jobs/[jobId]/edit'))
	);

	const listing = $derived(
		skeleton === 'jobs' ||
			skeleton === 'applicants' ||
			(!skeleton &&
				!page.error &&
				(page.route.id === '/dashboard/(recruiter)/jobs' ||
					page.route.id === '/dashboard/(recruiter)/jobs/[jobId]'))
	);

	const review = $derived(
		skeleton === 'review' ||
			(!skeleton &&
				!page.error &&
				page.route.id === '/dashboard/(recruiter)/applications/[applicationId]')
	);

	const swiss = $derived(listing || editor || review);

	// Applications and graph runs share the same "failed" status.
	setContext(
		'applicationBadge',
		() => listing || page.route.id === '/dashboard/(recruiter)/applications/[applicationId]'
	);
</script>

<div class={['min-h-dvh', swiss ? 'bg-swiss-canvas text-swiss-ink' : 'bg-canvas']}>
	<RecruiterNav compact={fullWidth} />
	<main
		class={fullWidth
			? ''
			: swiss
				? 'mx-auto w-[90%] max-w-[1200px] pt-[26px] pb-16 min-[1350px]:max-w-[1320px] sm:w-[89%]'
				: 'mx-auto max-w-[1200px] p-4 sm:p-6'}
	>
		{#if skeleton}
			<RouteSkeleton kind={skeleton} />
		{:else}
			{@render children()}
		{/if}
	</main>
</div>
