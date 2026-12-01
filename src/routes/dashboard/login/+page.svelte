<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Lock from '@lucide/svelte/icons/lock';
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import Input from '$lib/components/Input.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);
	let showPassword = $state(false);

	const COPY = {
		title: 'Sign in',
		description: 'Recruiter dashboard. Enter the team password.',
		password: 'Password',
		show: 'Show password',
		hide: 'Hide password',
		submit: 'Sign in',
		stay: 'You stay signed in for 12 hours on this browser.',
		sessionEnded: 'Your session ended. Sign in again to continue where you left off.',
		product:
			'Applicants chat with an AI screener for about 15 minutes. You review the transcript, scores with evidence quotes, and the agent graph as it runs, then decide who moves forward.',
		demoTitle: 'Demo access',
		demoBody: 'This is a public demo. Sign in with the password below.',
		copy: 'Copy',
		copyLabel: 'Copy demo password',
		copied: 'Copied'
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
		<form
			method="POST"
			class="flex flex-col gap-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
		>
			<Input
				label={COPY.password}
				name="password"
				type={showPassword ? 'text' : 'password'}
				autocomplete="current-password"
				required
				error={form?.error ?? undefined}
				class="h-12"
			>
				{#snippet trailing()}
					<button
						type="button"
						aria-label={showPassword ? COPY.hide : COPY.show}
						onclick={() => (showPassword = !showPassword)}
						class="flex h-full w-11 cursor-pointer items-center justify-center rounded-r-input text-muted outline-hidden hover:text-ink focus-visible:ring-2 focus-visible:ring-focus"
					>
						{#if showPassword}
							<EyeOff size={18} aria-hidden="true" />
						{:else}
							<Eye size={18} aria-hidden="true" />
						{/if}
					</button>
				{/snippet}
			</Input>
			<!-- 48px: an approved exception to the 40px button, as the page's only action. -->
			<Button type="submit" variant="primary" loading={submitting} class="h-12 w-full">
				{COPY.submit}
			</Button>
		</form>
		<p class="mt-4 text-caption text-helper">{COPY.stay}</p>
	</div>
	{#if data.demoPassword}
		<Notice class="w-full max-w-[400px]">
			<h2 class="text-body-sm font-bold text-ink">{COPY.demoTitle}</h2>
			<p class="text-body-sm text-muted">{COPY.demoBody}</p>
			<div
				class="mt-3 flex items-center justify-between gap-3 rounded-full border border-line bg-card py-1 pr-1 pl-4"
			>
				<span
					data-testid="demo-password"
					class="min-w-0 font-mono text-body-sm font-medium break-all text-ink select-all"
					>{data.demoPassword}</span
				>
				<CopyButton
					value={data.demoPassword}
					label={COPY.copy}
					size="sm"
					ariaLabel={COPY.copyLabel}
					announcement={COPY.copied}
				/>
			</div>
		</Notice>
	{/if}
</main>
