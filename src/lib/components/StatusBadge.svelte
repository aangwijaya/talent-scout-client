<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Circle from '@lucide/svelte/icons/circle';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Loader from '@lucide/svelte/icons/loader';
	import Mic from '@lucide/svelte/icons/mic';
	import Minus from '@lucide/svelte/icons/minus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import X from '@lucide/svelte/icons/x';
	import { getContext, type Component } from 'svelte';
	import type { ApplicationStatus, JobStatus, NodeStatus } from '$lib/server/api/types';
	import type { NodeVisual } from '$lib/stores/graph';

	type Status =
		| ApplicationStatus
		| JobStatus
		| NodeStatus
		| NodeVisual
		| 'needs_manual'
		| 'advisory'
		| 'typed'
		| 'spoken';

	type Props = {
		status: Status;
		/** Replaces the default label when it carries data, e.g. "Retry 2/3" or "Advisory · possible". */
		label?: string;
	};

	let { status, label }: Props = $props();

	// Icon badges retain their existing tints. Job and application labels use a matching dot.
	const variants = {
		idle: 'bg-subtle text-muted',
		brand: 'bg-wash text-brand-strong',
		success: 'bg-success-tint text-success-text',
		danger: 'bg-danger-tint text-danger-text',
		warning: 'bg-warning-tint text-warning-text',
		ai: 'bg-ai-tint text-ai-text',
		skipped: 'border border-dashed border-line-strong bg-card text-muted'
	};

	type Entry = { variant: keyof typeof variants; label: string; icon?: Component };
	const idle: Entry = { variant: 'idle', label: 'Idle', icon: Circle };
	const passed: Entry = { variant: 'success', label: 'Passed', icon: Check };

	const statuses: Record<Status, Entry> = {
		applied: { variant: 'idle', label: 'Applied' },
		invited: { variant: 'idle', label: 'Invited' },
		in_session: { variant: 'brand', label: 'In interview' },
		scoring: { variant: 'warning', label: 'Scoring' },
		review: { variant: 'brand', label: 'Ready to review' },
		shortlisted: { variant: 'success', label: 'Shortlisted' },
		rejected: { variant: 'danger', label: 'Rejected' },
		failed: { variant: 'danger', label: 'Failed', icon: X },
		open: { variant: 'success', label: 'Open' },
		closed: { variant: 'idle', label: 'Closed' },
		pending: idle,
		idle,
		running: { variant: 'brand', label: 'Running', icon: Loader },
		succeeded: passed,
		passed,
		skipped: { variant: 'skipped', label: 'Skipped', icon: Minus },
		retry: { variant: 'warning', label: 'Retry', icon: RotateCcw },
		gate: { variant: 'brand', label: 'Your review', icon: UserCheck },
		needs_manual: { variant: 'warning', label: 'Needs your review', icon: TriangleAlert },
		advisory: { variant: 'ai', label: 'Advisory', icon: Sparkles },
		typed: { variant: 'idle', label: 'Typed', icon: Keyboard },
		spoken: { variant: 'ai', label: 'Spoken', icon: Mic }
	};

	const applicationBadge = getContext<() => boolean>('applicationBadge');
	const entry = $derived(statuses[status]);
	const Icon = $derived(status === 'failed' && applicationBadge?.() ? undefined : entry.icon);
	const roles = {
		idle: 'text-swiss-muted',
		brand: 'text-swiss-brand',
		success: 'text-swiss-success-text',
		danger: 'text-swiss-danger-text',
		warning: 'text-swiss-warning-text',
		ai: 'text-swiss-ai-text',
		skipped: 'text-swiss-muted'
	};
</script>

{#if !Icon}
	<span
		class={[
			'inline-flex max-w-full items-center gap-2 text-[15px] leading-snug font-semibold',
			roles[entry.variant]
		]}
		><span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-current"></span>{label ??
			entry.label}</span
	>
{:else}
	<span
		class={[
			'inline-flex items-center gap-1 rounded-badge px-2.5 py-1 text-caption font-semibold whitespace-nowrap',
			variants[entry.variant]
		]}
	>
		<Icon
			size={12}
			aria-hidden="true"
			class={['shrink-0', status === 'running' && 'motion-safe:animate-spin']}
		/>
		{label ?? entry.label}
	</span>
{/if}
