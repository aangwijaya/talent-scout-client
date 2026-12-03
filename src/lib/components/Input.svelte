<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = HTMLInputAttributes & {
		label: string;
		error?: string;
		/** A control inside the field on the right, e.g. a 44px show/hide button. */
		trailing?: Snippet;
	};

	let { label, error, trailing, id, class: className, ...rest }: Props = $props();

	const generatedId = $props.id();
	const inputId = $derived(id ?? generatedId);
	const errorId = $derived(`${inputId}-error`);
</script>

<div class="flex flex-col gap-1">
	<label for={inputId} class="font-medium">{label}</label>
	<div class="relative">
		<input
			{...rest}
			id={inputId}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class={[
				'w-full rounded-input border bg-card p-3 text-base outline-hidden placeholder:text-helper focus:ring-2 focus:ring-focus disabled:cursor-not-allowed disabled:bg-subtle disabled:text-helper',
				error ? 'border-danger' : 'border-line-strong',
				trailing && 'pr-12',
				className
			]}
		/>
		{#if trailing}
			<div class="absolute inset-y-0 right-0 flex items-center">{@render trailing()}</div>
		{/if}
	</div>
	{#if error}
		<p id={errorId} role="alert" class="text-caption text-danger-text">{error}</p>
	{/if}
</div>
