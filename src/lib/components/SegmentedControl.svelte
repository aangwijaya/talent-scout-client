<script lang="ts" generics="T extends string">
	import { keyTarget } from './segmented';

	type Option = {
		value: T;
		label: string;
		/** Tabs mode: the id of the panel this tab shows. */
		controls?: string;
		/** Tabs mode: the tab's own id, for its panel's `aria-labelledby`. */
		id?: string;
		/** Shown after the label in mono, e.g. how many applicants have this status. */
		count?: number;
		/** Shown after the label in `warning-text`, e.g. "· 1 needs review". */
		note?: string;
		/** Not selectable; the arrow keys skip it. */
		disabled?: boolean;
		/** Id of the text that explains this option, e.g. why it is disabled. */
		describedby?: string;
		/** Classes of an 8px dot before the label, e.g. the Live indicator. */
		dot?: string;
	};

	type Props = {
		/** `tabs` switches panels (`tablist`); `radio` is a single choice (`radiogroup`). */
		mode: 'tabs' | 'radio';
		/** Accessible name of the group. */
		label: string;
		options: readonly Option[];
		value: T;
		onchange?: (value: T) => void;
		/** Marks the tab stop with `data-invalid`, so a form can focus it on error. */
		invalid?: boolean;
		/** Id of the error text that describes the group. */
		describedby?: string;
		underline?: boolean;
		tickets?: 'colored' | 'calm';
		class?: string;
	};

	let {
		mode,
		label,
		options,
		value = $bindable(),
		onchange,
		invalid = false,
		describedby,
		underline = false,
		tickets,
		class: className
	}: Props = $props();

	const tabs = $derived(mode === 'tabs');
	// The tab stop: the selected segment if it is enabled, else the first enabled one (else the first).
	const stop = $derived.by(() => {
		const selected = options.findIndex((o) => o.value === value && !o.disabled);
		return selected >= 0
			? selected
			: Math.max(
					0,
					options.findIndex((o) => !o.disabled)
				);
	});
	const buttons: HTMLButtonElement[] = $state([]);

	function select(next: T) {
		if (next === value) return;
		value = next;
		onchange?.(next);
	}

	function onkeydown(event: KeyboardEvent, index: number) {
		let target = keyTarget(event.key, index, options.length);
		if (target === null) return;
		event.preventDefault();
		// Step past disabled options in the key's direction; Home and End move inward.
		const back = ['ArrowLeft', 'ArrowUp', 'End'].includes(event.key);
		for (let n = 0; n < options.length && options[target].disabled; n++) {
			target = (target + (back ? -1 : 1) + options.length) % options.length;
		}
		if (options[target].disabled) return;
		select(options[target].value);
		buttons[target]?.focus();
	}
</script>

{#snippet caption(option: Option)}
	{option.label}
	{#if option.note}
		<span class="ml-1 font-semibold text-warning-text">{option.note}</span>
	{/if}
	{#if option.count !== undefined}
		<span
			class={tickets || underline
				? [
						'ml-1.5 text-body-sm font-medium tabular-nums',
						tickets && option.value === value && 'text-swiss-highlight'
					]
				: 'ml-1.5 font-mono text-caption'}>{option.count}</span
		>
	{/if}
	<!-- Last in the markup so the label and its note lead the text; `order-first` draws it first. -->
	{#if option.dot}
		<span aria-hidden="true" class={['order-first mr-2 size-2 shrink-0 rounded-full', option.dot]}
		></span>
	{/if}
{/snippet}

<div
	role={tabs ? 'tablist' : 'radiogroup'}
	aria-label={label}
	aria-describedby={describedby}
	class={[
		tickets
			? ['flex gap-1.5', tickets === 'calm' && 'flex-wrap']
			: underline
				? 'flex flex-wrap gap-x-5 border-b border-swiss-line max-sm:justify-between max-sm:gap-x-1'
				: 'inline-flex max-w-full gap-1 rounded-full bg-subtle p-1',
		className
	]}
>
	{#each options as option, i (option.value)}
		{@const selected = option.value === value}
		<button
			bind:this={buttons[i]}
			type="button"
			role={tabs ? 'tab' : 'radio'}
			aria-selected={tabs ? selected : undefined}
			aria-checked={tabs ? undefined : selected}
			id={option.id}
			aria-controls={tabs ? option.controls : undefined}
			aria-describedby={option.describedby}
			disabled={option.disabled}
			tabindex={i === stop ? 0 : -1}
			data-invalid={invalid && i === stop ? '' : undefined}
			onclick={() => select(option.value)}
			onkeydown={(event) => onkeydown(event, i)}
			data-tone={tickets
				? selected
					? 'ink'
					: tickets === 'calm'
						? 'gray'
						: ['lilac', 'blush', 'yellow'][i % 3]
				: undefined}
			class={[
				tickets
					? [
							'ticket max-w-full min-w-11 cursor-pointer sm:[--ticket-padding:6px_14px_6px_24px]',
							tickets === 'colored' && 'max-sm:min-w-0 max-sm:flex-1'
						]
					: underline
						? [
								'inline-flex min-h-12 min-w-11 cursor-pointer items-center border-b-[3px] font-semibold focus-visible:outline-2 focus-visible:outline-swiss-focus disabled:cursor-not-allowed disabled:opacity-70',
								selected
									? ['border-swiss-stroke', tabs ? 'text-swiss-brand' : 'text-swiss-ink']
									: 'border-transparent text-swiss-muted hover:text-swiss-ink'
							]
						: [
								'inline-flex h-8 cursor-pointer items-center justify-center rounded-full px-3.5 text-body-sm whitespace-nowrap outline-hidden transition-[color,background-color,box-shadow] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed touch:h-11',
								selected
									? 'bg-card font-bold text-ink shadow-hover'
									: 'font-semibold text-muted enabled:hover:text-ink'
							]
			]}
		>
			{#if tickets}
				<span class="ticket-face">
					<span>{@render caption(option)}</span>
				</span>
			{:else}
				{@render caption(option)}
			{/if}
		</button>
	{/each}
</div>
