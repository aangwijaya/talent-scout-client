<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Circle from '@lucide/svelte/icons/circle';
	import Eye from '@lucide/svelte/icons/eye';
	import Hourglass from '@lucide/svelte/icons/hourglass';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Loader from '@lucide/svelte/icons/loader';
	import Mail from '@lucide/svelte/icons/mail';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Mic from '@lucide/svelte/icons/mic';
	import Minus from '@lucide/svelte/icons/minus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import X from '@lucide/svelte/icons/x';
	import type { Component } from 'svelte';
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

	// DESIGN.md §2.2 and §3: role tint fill, role `-text` label and icon.
	const variants = {
		idle: 'bg-subtle text-muted',
		brand: 'bg-wash text-brand-strong',
		success: 'bg-success-tint text-success-text',
		danger: 'bg-danger-tint text-danger-text',
		warning: 'bg-warning-tint text-warning-text',
		ai: 'bg-ai-tint text-ai-text',
		skipped: 'border border-dashed border-line-strong bg-card text-muted'
	};

	type Entry = { variant: keyof typeof variants; label: string; icon: Component };
	const idle: Entry = { variant: 'idle', label: 'Idle', icon: Circle };
	const passed: Entry = { variant: 'success', label: 'Passed', icon: Check };

	const statuses: Record<Status, Entry> = {
		applied: { variant: 'idle', label: 'Applied', icon: Circle },
		invited: { variant: 'idle', label: 'Invited', icon: Mail },
		in_session: { variant: 'brand', label: 'In interview', icon: MessageCircle },
		scoring: { variant: 'warning', label: 'Scoring', icon: Hourglass },
		review: { variant: 'brand', label: 'Ready to review', icon: Eye },
		shortlisted: { variant: 'success', label: 'Shortlisted', icon: Check },
		rejected: { variant: 'danger', label: 'Rejected', icon: X },
		failed: { variant: 'danger', label: 'Failed', icon: X },
		open: { variant: 'success', label: 'Open', icon: Check },
		closed: { variant: 'idle', label: 'Closed', icon: Circle },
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

	const entry = $derived(statuses[status]);
</script>

<span
	class={[
		'inline-flex items-center gap-1 rounded-badge px-2.5 py-1 text-caption font-semibold whitespace-nowrap',
		variants[entry.variant]
	]}
>
	<entry.icon
		size={12}
		aria-hidden="true"
		class={['shrink-0', status === 'running' && 'motion-safe:animate-spin']}
	/>
	{label ?? entry.label}
</span>
