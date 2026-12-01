<script lang="ts">
	import { page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import Logo from '$lib/components/Logo.svelte';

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

<main class="min-h-dvh bg-canvas px-4 py-10 text-body">
	<div class="mx-auto flex max-w-[480px] flex-col gap-8">
		<Logo />
		<div
			class="flex flex-col items-start gap-3 rounded-panel border border-line bg-card p-6 shadow-panel sm:p-8"
		>
			<h1 class="text-heading-sm font-extrabold text-ink">{COPY.heading}</h1>
			<p role="alert" class="text-base text-body">{message}</p>
			{#if !known}
				<Button variant="primary" class="mt-2" onclick={() => location.reload()}>
					{COPY.retry}
				</Button>
			{/if}
		</div>
	</div>
</main>
