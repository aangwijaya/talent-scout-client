<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Info from '@lucide/svelte/icons/info';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { Component, Snippet } from 'svelte';
	import Button from './Button.svelte';

	type Variant = 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'ai';

	type Props = {
		variant?: Variant;
		/** Replaces the variant's icon, e.g. `clock` for a running warning. */
		icon?: Component;
		/** An optional action at the end: a link when it has an `href`, otherwise a button. */
		action?: {
			label: string;
			href?: string;
			onclick?: () => void;
			id?: string;
			loading?: boolean;
			style?: 'secondary';
		};
		/** Overrides the live region: danger is `alert`, the rest `status`. */
		role?: 'alert' | 'status';
		class?: string;
		children: Snippet;
	};

	let { variant = 'info', icon, action, role, class: className, children }: Props = $props();

	// DESIGN.md §3 Notice: fill, then the icon in the role's `-text`.
	const variants: Record<Variant, { fill: string; icon: string; Icon: Component }> = {
		info: { fill: 'bg-wash', icon: 'text-brand-strong', Icon: Info },
		success: { fill: 'bg-success-tint', icon: 'text-success-text', Icon: Check },
		warning: { fill: 'bg-warning-tint', icon: 'text-warning-text', Icon: TriangleAlert },
		danger: { fill: 'bg-danger-tint', icon: 'text-danger-text', Icon: TriangleAlert },
		neutral: { fill: 'bg-subtle', icon: 'text-muted', Icon: Info },
		ai: { fill: 'bg-ai-tint', icon: 'text-ai-text', Icon: Sparkles }
	};

	const style = $derived(variants[variant]);
	const Icon = $derived(icon ?? style.Icon);
</script>

<div
	role={role ?? (variant === 'danger' ? 'alert' : 'status')}
	data-notice={variant}
	class={[
		'flex flex-wrap gap-x-3 gap-y-2 rounded-card py-3 text-body-sm text-ink',
		style.fill,
		action?.style === 'secondary' ? 'items-center pr-3.5 pl-[42px]' : 'items-start px-3.5',
		className
	]}
>
	<div
		class={[
			'flex min-w-0 flex-1 items-start gap-2.5',
			action?.style === 'secondary' ? 'relative basis-54' : 'basis-60'
		]}
	>
		<Icon
			size={18}
			aria-hidden="true"
			class={['mt-px shrink-0', style.icon, action?.style === 'secondary' && 'absolute -left-7']}
		/>
		<div class="min-w-0 flex-1 [overflow-wrap:anywhere]">{@render children()}</div>
	</div>
	{#if action}
		{#if action.href !== undefined}
			<Button href={action.href} size="sm" class="shrink-0">{action.label}</Button>
		{:else}
			<Button
				id={action.id}
				variant={action.style}
				size={action.style === 'secondary' ? 'md' : 'sm'}
				class="shrink-0"
				loading={action.loading}
				onclick={action.onclick}>{action.label}</Button
			>
		{/if}
	{/if}
</div>
