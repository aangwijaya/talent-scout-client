<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		description?: string;
		/** After the dialog closed and focus went back to the opener. */
		onclose?: () => void;
		children: Snippet;
	};

	let { title, description, onclose, children }: Props = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement;
	let closeButton: HTMLButtonElement;
	let opener: HTMLElement | null = null;
	let pressedBackdrop = false;

	/** Opens as a modal (the page behind is inert) and focuses `[data-autofocus]` or Close. */
	export function open(from: EventTarget | null = document.activeElement) {
		opener = from instanceof HTMLElement ? from : null;
		dialog.showModal();
		(dialog.querySelector<HTMLElement>('[data-autofocus]') ?? closeButton).focus();
	}

	export function close() {
		if (dialog.open) dialog.close();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		close();
	}

	function handleClose() {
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
	class="mx-4 mt-6 mb-auto w-[calc(100%-2rem)] max-w-[440px] overflow-visible bg-transparent p-0 backdrop:bg-ink/55 sm:mx-auto sm:my-auto sm:w-full"
>
	<div
		class="relative flex flex-col gap-4 rounded-panel bg-card px-5 py-6 shadow-[0_24px_64px_color-mix(in_srgb,var(--color-ink)_24%,transparent)] sm:p-8"
	>
		<button
			bind:this={closeButton}
			type="button"
			aria-label="Close"
			onclick={close}
			class="absolute top-2 right-2 flex size-11 cursor-pointer items-center justify-center rounded-full text-muted outline-hidden hover:bg-subtle hover:text-ink focus-visible:ring-2 focus-visible:ring-focus sm:top-3 sm:right-3"
		>
			<X size={20} aria-hidden="true" />
		</button>
		<div class="pr-10">
			<h2 id="{id}-title" class="text-heading-sm font-extrabold text-ink">{title}</h2>
			{#if description}
				<p id="{id}-description" class="mt-1 text-body-sm text-muted">{description}</p>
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
