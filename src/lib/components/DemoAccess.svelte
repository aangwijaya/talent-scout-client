<script lang="ts">
	import CopyButton from './CopyButton.svelte';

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

<div
	role="status"
	class={['bg-lilac-mist/35 px-3 pt-3 pb-1 text-swiss-ink sm:px-[18px] sm:pt-4 sm:pb-2', className]}
>
	<svelte:element this={heading} class="text-[17px] font-bold tracking-tight"
		>{COPY.title}</svelte:element
	>
	<p class="text-body-sm">{COPY.body}</p>
	<div
		class="mt-2 flex flex-wrap items-center justify-between gap-x-2 border-t border-dashed border-swiss-line-strong sm:mt-3 sm:pt-1"
	>
		<code
			data-testid="demo-password"
			class="min-w-0 bg-swiss-highlight px-1 text-[15px] font-medium break-all select-all sm:text-base"
			>{password}</code
		>
		<CopyButton
			value={password}
			label={COPY.copy}
			ariaLabel={COPY.copyLabel}
			announcement={COPY.copied}
			class="border-transparent! bg-transparent! px-1! text-swiss-ink! hover:underline [&_svg]:text-swiss-brand"
		/>
	</div>
</div>
