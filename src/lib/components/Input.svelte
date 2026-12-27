<script lang="ts">
	import { untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = HTMLInputAttributes & {
		label: string;
		error?: string;
		/** `swiss` is the Swiss Paper field; pages that have not migrated keep the default. */
		look?: 'harbor' | 'swiss';
		/** A control inside the field on the right, e.g. a 44px show/hide button. */
		trailing?: Snippet;
	};

	let {
		label,
		error,
		look = 'harbor',
		trailing,
		id,
		class: className,
		value,
		defaultValue,
		...rest
	}: Props = $props();

	const initialValue = untrack(() => value);
	const generatedId = $props.id();
	const inputId = $derived(id ?? generatedId);
	const errorId = $derived(`${inputId}-error`);
	const swiss = $derived(look === 'swiss');
</script>

<div class={['flex flex-col', swiss ? 'gap-1.5' : 'gap-1']}>
	<label for={inputId} class={swiss ? 'text-base font-[650]' : 'font-medium'}>{label}</label>
	<div class="relative">
		<input
			{...rest}
			defaultValue={defaultValue ?? initialValue}
			{@attach (input) => {
				// Let the browser keep edits made before hydration, then apply later prop changes.
				let previousValue = initialValue;
				$effect(() => {
					if (value === previousValue) return;
					input.value = String(value ?? '');
					previousValue = value;
				});
			}}
			id={inputId}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class={[
				'w-full border bg-card text-base outline-hidden placeholder:text-helper disabled:cursor-not-allowed disabled:bg-subtle disabled:text-helper',
				swiss
					? 'h-[47px] rounded-badge px-[13px]'
					: 'rounded-input p-3 focus:ring-2 focus:ring-focus',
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
		<p
			id={errorId}
			role="alert"
			class={[swiss ? 'text-body-sm' : 'text-caption', 'text-danger-text']}
		>
			{error}
		</p>
	{/if}
</div>
