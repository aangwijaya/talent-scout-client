<script lang="ts">
	import Loader from '@lucide/svelte/icons/loader';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Common = {
		variant?: 'primary' | 'secondary' | 'neutral' | 'destructive' | 'ai' | 'ghost' | 'ghost-brand';
		/**
		 * `lg` is the 52px main applicant action (DESIGN.md §3), `cta` the 48px landing action;
		 * `sm` is for table rows.
		 */
		size?: 'sm' | 'md' | 'cta' | 'lg';
		children: Snippet;
	};
	type ButtonProps = Common & HTMLButtonAttributes & { href?: undefined; loading?: boolean };
	type LinkProps = Common & HTMLAnchorAttributes & { href: string; loading?: undefined };
	type Props = ButtonProps | LinkProps;

	let {
		variant = 'neutral',
		size = 'md',
		loading = false,
		class: className,
		children,
		...rest
	}: Props = $props();

	const swiss = $derived(variant === 'primary' || variant === 'secondary');
	const variants = {
		primary: 'border-swiss-brand-strong bg-swiss-brand-strong text-swiss-card hover:shadow-hover',
		secondary: 'border-swiss-line-strong bg-swiss-card text-swiss-ink hover:bg-swiss-wash',
		neutral: 'border-line bg-card text-ink hover:bg-subtle',
		destructive: 'border-danger bg-card text-danger-text hover:bg-danger-tint',
		ai: 'border-ai-tint bg-ai-tint text-ai-text hover:shadow-hover',
		ghost: 'border-transparent bg-transparent text-muted hover:bg-subtle hover:text-ink',
		'ghost-brand': 'border-transparent bg-transparent text-brand-strong hover:bg-wash'
	};
	// Under a finger (`touch:`) every size is at least a 44px target; a mouse keeps the compact heights.
	const sizes = {
		sm: 'h-8 gap-1.5 px-3 text-body-sm touch:h-11',
		md: 'h-10 gap-2 px-4 text-body-sm touch:h-11',
		cta: 'h-12 gap-2 px-6 text-base',
		lg: 'h-13 gap-2 px-6 text-base'
	};
	const classes = $derived([
		'inline-flex cursor-pointer items-center justify-center rounded-full border whitespace-nowrap outline-hidden transition-[color,background-color,box-shadow] focus-visible:ring-2 focus-visible:ring-swiss-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:shadow-none motion-reduce:transition-none',
		variants[variant],
		sizes[size],
		swiss || size === 'lg' ? 'font-bold' : 'font-semibold',
		swiss
			? 'leading-none disabled:border-swiss-subtle disabled:bg-swiss-subtle disabled:text-swiss-muted [&_svg]:shrink-0'
			: 'disabled:border-subtle disabled:bg-subtle disabled:text-muted',
		swiss && size === 'md' && 'min-h-11 text-[15px]',
		swiss && size === 'cta' && 'max-sm:px-4',
		className
	]);
</script>

{#snippet content()}
	{#if variant === 'ai' && !loading}
		<Sparkles size={16} aria-hidden="true" class="shrink-0" />
	{/if}
	{@render children()}
{/snippet}

{#if rest.href !== undefined}
	<a {...rest} class={classes}>{@render content()}</a>
{:else}
	<button
		type="button"
		{...rest}
		disabled={rest.disabled || loading}
		aria-busy={loading || undefined}
		class={classes}
	>
		{#if loading}
			<Loader size={16} aria-hidden="true" class="motion-safe:animate-spin" />
		{/if}
		{@render content()}
	</button>
{/if}
