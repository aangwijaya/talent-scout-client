<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import { enhance, type SubmitFunction } from '$app/forms';
	import DemoAccess from './DemoAccess.svelte';
	import Button from './Button.svelte';
	import Input from './Input.svelte';

	type AfterSubmit = Parameters<Exclude<Awaited<ReturnType<SubmitFunction>>, void>>[0];

	type Props = {
		/** The login action's URL; omitted on the sign-in page itself. */
		action?: string;
		error?: string | null;
		demoPassword?: string | null;
		demoHeading?: 'h2' | 'h3';
		/** Handles the action's result; the submit button shows its loading state until it settles. */
		onresult: (submitted: AfterSubmit) => Promise<void> | void;
	};

	let { action, error, demoPassword, demoHeading, onresult }: Props = $props();
	let form: HTMLFormElement;
	let submitting = $state(false);
	let showPassword = $state(false);
	let demoFilled = $state(false);

	const COPY = {
		password: 'Password',
		show: 'Show password',
		hide: 'Hide password',
		submit: 'Sign in',
		stay: 'You stay signed in for 12 hours on this browser.'
	};
</script>

<div>
	<form
		bind:this={form}
		method="POST"
		{action}
		class="flex flex-col gap-4 [&_label]:font-bold!"
		use:enhance={() => {
			submitting = true;
			// The handler current at submit time gets the result, even if the prop changes meanwhile.
			const handle = onresult;
			return async (submitted) => {
				try {
					await handle(submitted);
				} finally {
					submitting = false;
				}
			};
		}}
	>
		{#if demoPassword}
			<DemoAccess
				password={demoPassword}
				heading={demoHeading}
				filled={demoFilled}
				onuse={(password) => {
					const field = form.querySelector<HTMLInputElement>('input[name="password"]');
					if (field) {
						field.value = password;
						demoFilled = true;
					}
				}}
			/>
		{/if}
		<Input
			label={COPY.password}
			name="password"
			oninput={(event) => {
				if (event.currentTarget.value !== demoPassword) demoFilled = false;
			}}
			type={showPassword ? 'text' : 'password'}
			autocomplete="current-password"
			required
			data-autofocus
			error={error ?? undefined}
			class={['h-12 rounded-[4px]! focus:ring-swiss-focus!', !error && 'border-swiss-line-strong!']}
		>
			{#snippet trailing()}
				<button
					type="button"
					aria-label={showPassword ? COPY.hide : COPY.show}
					onclick={() => (showPassword = !showPassword)}
					class="flex h-full w-11 cursor-pointer items-center justify-center rounded-r-input text-swiss-brand outline-hidden hover:text-swiss-ink focus-visible:ring-2 focus-visible:ring-swiss-focus"
				>
					{#if showPassword}
						<EyeOff size={18} aria-hidden="true" />
					{:else}
						<Eye size={18} aria-hidden="true" />
					{/if}
				</button>
			{/snippet}
		</Input>
		<Button
			type="submit"
			variant="primary"
			size="cta"
			loading={submitting}
			class="w-full shadow-md"
		>
			{COPY.submit}
		</Button>
	</form>
	<p class="mt-3 text-center text-[13px] text-swiss-muted">{COPY.stay}</p>
</div>
