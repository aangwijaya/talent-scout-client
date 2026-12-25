<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		description?: string;
		/** A tall sheet: at the right edge on desktop, from the bottom on phones. */
		sheet?: boolean;
		/** After the dialog closed and focus went back to the opener. */
		onclose?: () => void;
		children: Snippet;
	};

	let { title, description, sheet = false, onclose, children }: Props = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement;
	let closeButton: HTMLButtonElement;
	let opener: HTMLElement | null = null;
	let opened = false;
	let pressedBackdrop = false;

	/** Opens as a modal (the page behind is inert) and focuses `[data-autofocus]` or Close. */
	export function open(from: EventTarget | null = document.activeElement) {
		opener = from instanceof HTMLElement ? from : null;
		dialog.showModal();
		opened = true;
		(dialog.querySelector<HTMLElement>('[data-autofocus]') ?? closeButton).focus();
	}

	export function close() {
		if (!dialog.open) return;
		dialog.close();
		handleClose();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		close();
	}

	/**
	 * Runs once per close, right away: the browser sends its `close` event later, when a quick key
	 * press may have opened the dialog again.
	 */
	function handleClose() {
		if (!opened || dialog.open) return;
		opened = false;
		opener?.focus();
		opener = null;
		onclose?.();
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	aria-describedby={description ? `${id}-description` : undefined}
	data-scroll-lock
	{onkeydown}
	oncancel={(event) => {
		event.preventDefault();
		close();
	}}
	onmousedown={(event) => (pressedBackdrop = event.target === dialog)}
	onclick={(event) => {
		if (pressedBackdrop && event.target === dialog) close();
		pressedBackdrop = false;
	}}
	onclose={handleClose}
	class={[
		'overflow-y-auto overscroll-contain bg-swiss-card p-0 text-swiss-ink shadow-panel backdrop:bg-swiss-ink/55',
		sheet
			? 'mx-auto mt-auto mb-0 h-[min(685px,94dvh)] max-h-none w-full max-w-[430px] lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:w-[min(460px,90vw)] lg:max-w-none'
			: 'm-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-[450px] rounded-[5px]'
	]}
>
	<div
		class={sheet
			? 'relative'
			: 'relative flex flex-col gap-4 px-4 py-5 min-[356px]:px-5 sm:gap-5 sm:px-8 sm:py-7'}
	>
		<button
			bind:this={closeButton}
			type="button"
			aria-label="Close"
			onclick={close}
			class={[
				'flex size-11 cursor-pointer items-center justify-center rounded-full text-swiss-brand outline-hidden hover:bg-swiss-wash focus-visible:ring-2 focus-visible:ring-swiss-focus',
				sheet
					? 'sticky top-3 z-20 float-right mr-3 max-lg:text-paper max-lg:hover:bg-paper/10 max-lg:focus-visible:!outline-lemon-zest'
					: 'absolute top-2 right-2 sm:top-3 sm:right-3'
			]}
		>
			<X size={20} aria-hidden="true" />
		</button>
		<div
			class={sheet
				? 'sticky top-0 z-10 bg-obsidian px-5 py-3 pr-16 text-paper lg:bg-swiss-card lg:text-swiss-ink'
				: 'pr-10'}
		>
			<h2
				id="{id}-title"
				class={[
					'leading-tight font-extrabold tracking-[-0.04em]',
					sheet ? 'text-[24px] lg:text-[28px]' : 'text-[29px] sm:text-[34px]'
				]}
			>
				{title}
			</h2>
			{#if description}
				<p
					id="{id}-description"
					class={['mt-1 text-[15px]', sheet ? 'lg:text-swiss-muted' : 'text-swiss-muted']}
				>
					{description}
				</p>
			{/if}
		</div>
		{@render children()}
	</div>
</dialog>

<style>
	/* The page behind a modal doesn't scroll. */
	:global(html:has(dialog[data-scroll-lock][open])) {
		overflow: hidden;
	}
</style>
