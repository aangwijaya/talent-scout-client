<script lang="ts">
	import { page } from '$app/state';
	import ApplyShell from '$lib/components/ApplyShell.svelte';
	import Button from '$lib/components/Button.svelte';

	const COPY = {
		heading: "We can't open this session",
		fallback: 'Something went wrong while loading your session. Please try again in a moment.',
		retry: 'Try again'
	};
	const known = $derived(page.status === 404 || page.status === 410);
	const message = $derived((known && page.error?.message) || COPY.fallback);
</script>

<svelte:head>
	<title>Screening session · Talent Scout</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<ApplyShell space="interview">
	<h1 class="apply-hero">{COPY.heading}</h1>
	<p role="alert" class="apply-lead mt-[18px] max-w-[36ch] lg:mt-[22px]">{message}</p>
	{#if !known}
		<Button variant="primary" class="mt-6" onclick={() => location.reload()}>
			{COPY.retry}
		</Button>
	{/if}
</ApplyShell>
