<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import DemoAccess from '$lib/components/DemoAccess.svelte';
	import LoginForm from '$lib/components/LoginForm.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const COPY = {
		title: 'Sign in',
		description: 'Enter your team password for the dashboard.',
		sessionEnded: 'Your session ended. Sign in again to continue where you left off.',
		product:
			'Applicants chat with an AI screener for about 15 minutes. You review the transcript, scores with evidence quotes, and the agent graph as it runs, then decide who moves forward.'
	};
</script>

<svelte:head><title>Sign in · Talent Scout</title></svelte:head>

<main
	class="flex min-h-dvh flex-col items-center gap-5 bg-swiss-canvas px-4 pt-10 pb-10 text-swiss-ink sm:justify-center"
>
	<div class="flex w-full max-w-[450px] flex-col gap-3">
		<Logo size="lg" />
		<p class="text-[15px] text-swiss-muted">{COPY.product}</p>
	</div>
	<div class="w-full max-w-[450px] border border-swiss-line bg-swiss-card p-4 shadow-card sm:p-8">
		{#if data.sessionEnded && !form?.error}
			<Notice icon={Lock} class="mb-6">{COPY.sessionEnded}</Notice>
		{/if}
		<h1 class="text-[29px] leading-tight font-extrabold tracking-[-0.04em] sm:text-[34px]">
			{COPY.title}
		</h1>
		<p class="mt-1 mb-5 text-[15px] text-swiss-muted">{COPY.description}</p>
		{#if data.demoPassword}<DemoAccess password={data.demoPassword} class="mb-5" />{/if}
		<LoginForm error={form?.error} onresult={({ update }) => update()} />
	</div>
</main>
