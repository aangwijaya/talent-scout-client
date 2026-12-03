<script lang="ts">
	import CopyButton from './CopyButton.svelte';
	import Notice from './Notice.svelte';

	type Props = {
		password: string;
		/** `h2` on the sign-in page, `h3` inside the sign-in dialog. */
		heading?: 'h2' | 'h3';
		class?: string;
	};

	let { password, heading = 'h2', class: className }: Props = $props();

	const COPY = {
		title: 'Demo access',
		body: 'This is a public demo. Sign in with the password below.',
		copy: 'Copy',
		copyLabel: 'Copy demo password',
		copied: 'Copied'
	};
</script>

<Notice class={className}>
	<svelte:element this={heading} class="text-body-sm font-bold text-ink"
		>{COPY.title}</svelte:element
	>
	<p class="text-body-sm text-muted">{COPY.body}</p>
	<div
		class="mt-3 flex items-center justify-between gap-3 rounded-full border border-line bg-card py-1 pr-1 pl-4"
	>
		<span
			data-testid="demo-password"
			class="min-w-0 font-mono text-body-sm font-medium break-all text-ink select-all"
			>{password}</span
		>
		<CopyButton
			value={password}
			label={COPY.copy}
			size="sm"
			ariaLabel={COPY.copyLabel}
			announcement={COPY.copied}
		/>
	</div>
</Notice>
