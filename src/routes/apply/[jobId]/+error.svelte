<script lang="ts">
	import { page } from '$app/state';
	import ApplyShell from '$lib/components/ApplyShell.svelte';
	import Button from '$lib/components/Button.svelte';

	const COPY = {
		heading: "We can't show this job",
		fallback: 'Something went wrong while loading this job. Please try again in a moment.',
		retry: 'Try again'
	};
	const known = $derived(page.status === 404);
	const message = $derived((known && page.error?.message) || COPY.fallback);
</script>

<svelte:head>
	<title>Apply · Talent Scout</title>
</svelte:head>

<ApplyShell>
	<h1 class="apply-hero">{COPY.heading}</h1>
	<p role="alert" class="apply-lead mt-[18px] max-w-[36ch] lg:mt-[22px]">{message}</p>
	{#if !known}
		<Button variant="primary" class="mt-6" onclick={() => location.reload()}>
			{COPY.retry}
		</Button>
	{/if}
</ApplyShell>
