<script lang="ts">
	import { navigating, page } from '$app/state';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { setContext, type Snippet } from 'svelte';
	import RecruiterNav from '$lib/components/RecruiterNav.svelte';
	import RouteSkeleton from './RouteSkeleton.svelte';
	import { skeletonFor } from './skeleton';

	let { children }: { children: Snippet } = $props();

	const applicantsRoute = '/dashboard/(recruiter)/jobs/[jobId]';
	const reviewRoute = '/dashboard/(recruiter)/applications/[applicationId]';
	let reviewQueue: { reviewPath: string; queueUrl: URL } | undefined;

	// Browser Back already restores the URL. The review breadcrumb links to the bare job URL.
	beforeNavigate(({ from, to, type, cancel }) => {
		if (to?.route.id === reviewRoute && from?.route.id === applicantsRoute) {
			reviewQueue = { reviewPath: to.url.pathname, queueUrl: from.url };
		}
		if (
			type === 'link' &&
			from?.route.id === reviewRoute &&
			from.url.pathname === reviewQueue?.reviewPath &&
			to?.route.id === applicantsRoute &&
			to.params?.jobId &&
			to.url.pathname === reviewQueue.queueUrl.pathname &&
			!to.url.search &&
			reviewQueue.queueUrl.search
		) {
			const jobId = to.params.jobId;
			const search = reviewQueue.queueUrl.search;
			cancel();
			// Start the replacement after Kit finishes cancelling the original click.
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- the query came from the matched queue
			queueMicrotask(() => void goto(`${resolve(applicantsRoute, { jobId })}${search}`));
		}
	});

	// Moving to another dashboard page: show a skeleton in its shape until the load returns. A
	// filter change on the same page is handled by the page itself, which keeps its header.
	const skeleton = $derived(skeletonFor(navigating.to?.route.id, page.route.id));

	const run = $derived(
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

	const swiss = $derived(listing || editor || review || run);

	// Applications and graph runs share the same "failed" status.
	setContext(
		'applicationBadge',
		() => listing || page.route.id === '/dashboard/(recruiter)/applications/[applicationId]'
	);
</script>

<div class={['min-h-dvh', swiss ? 'bg-swiss-canvas text-swiss-ink' : 'bg-canvas']}>
	<RecruiterNav />
	<main
		class={swiss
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
