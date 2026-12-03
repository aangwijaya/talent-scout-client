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
		description: 'Recruiter dashboard. Enter the team password.',
		sessionEnded: 'Your session ended. Sign in again to continue where you left off.',
		product:
			'Applicants chat with an AI screener for about 15 minutes. You review the transcript, scores with evidence quotes, and the agent graph as it runs, then decide who moves forward.'
	};
</script>

<svelte:head><title>Sign in · Talent Scout</title></svelte:head>

<main
	class="flex min-h-dvh flex-col items-center gap-5 bg-canvas px-4 pt-10 pb-10 sm:justify-center"
>
	<div class="flex w-full max-w-[400px] flex-col gap-3">
		<Logo size="lg" />
		<p class="text-[15px] text-body">{COPY.product}</p>
	</div>
	<div
		class="w-full max-w-[400px] rounded-panel border border-line bg-card p-6 shadow-panel sm:p-8"
	>
		{#if data.sessionEnded && !form?.error}
			<Notice icon={Lock} class="mb-6">{COPY.sessionEnded}</Notice>
		{/if}
		<h1 class="text-heading-sm font-extrabold text-ink">{COPY.title}</h1>
		<p class="mt-1 mb-6 text-body-sm text-muted">{COPY.description}</p>
		<LoginForm error={form?.error} onresult={({ update }) => update()} />
	</div>
	{#if data.demoPassword}
		<DemoAccess password={data.demoPassword} class="w-full max-w-[400px]" />
	{/if}
</main>
