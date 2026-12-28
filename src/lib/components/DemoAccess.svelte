<script lang="ts">
	import CopyButton from './CopyButton.svelte';

	type Props = {
		password: string;
		/** `h2` on the sign-in page, `h3` inside the sign-in dialog. */
		heading?: 'h2' | 'h3';
		onuse: (password: string) => void;
	};

	let { password, heading = 'h2', onuse }: Props = $props();

	let filled = $state(false);

	const COPY = {
		title: 'Demo access',
		body: 'This is a public demo. Sign in with the password below.',
		copy: 'Copy',
		copyLabel: 'Copy demo password',
		copied: 'Copied',
		use: 'Use demo password',
		filled: 'Password filled. Select Sign in to continue.'
	};
</script>

<div class="bg-lilac-mist/35 px-3 pt-3 pb-1 text-swiss-ink sm:px-[18px] sm:pt-4 sm:pb-2">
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
	<button
		type="button"
		class="inline-flex min-h-11 cursor-pointer items-center font-bold text-swiss-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-swiss-focus"
		onclick={() => {
			onuse(password);
			filled = true;
		}}>{COPY.use}</button
	>
	<p role="status" class="text-body-sm">{filled ? COPY.filled : ''}</p>
</div>
