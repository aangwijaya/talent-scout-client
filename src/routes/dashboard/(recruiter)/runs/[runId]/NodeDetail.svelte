<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '$lib/components/Button.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { NODE_DESCRIPTIONS, PLAIN_NAMES } from '$lib/components/graph-copy';
	import {
		NODE_TYPE_LABELS,
		formatCount,
		formatDuration,
		formatNodeCost,
		shortModel,
		statusLabel
	} from '$lib/components/graph-layout';
	import type { NodeState } from '$lib/stores/graph';

	type Props = {
		node: NodeState;
		pinned: boolean;
		/** The application the recruiter came from (`?from=`), for the human gate's link. */
		applicationId: string | null;
		onfollow: () => void;
		/** Phones: shown inside an expanded Steps row, which already names the step. */
		inline?: boolean;
	};

	let { node, pinned, applicationId, onfollow, inline = false }: Props = $props();

	const isCode = $derived(node.type === 'code');
	const isGate = $derived(node.type === 'human_gate');
</script>

<section
	aria-labelledby={inline ? undefined : 'node-detail-title'}
	class={inline ? 'px-4 pb-4' : 'border-b border-line px-6 py-5'}
>
	{#if !inline}
		<div class="flex flex-wrap items-start justify-between gap-2">
			<div class="min-w-0">
				<h2 id="node-detail-title" class="text-subheading font-bold text-ink">
					{PLAIN_NAMES[node.id]}
				</h2>
			</div>
			<StatusBadge status={node.visual} label={statusLabel(node)} />
		</div>
	{/if}
	<p class="font-mono text-caption [overflow-wrap:anywhere] text-muted">
		{node.id} · {NODE_TYPE_LABELS[node.type]} · {isCode || isGate
			? 'no model'
			: node.model
				? shortModel(node.model)
				: '—'}
	</p>
	<p class="mt-2 text-body-sm text-body">{NODE_DESCRIPTIONS[node.id]}</p>

	{#if !inline}
		{#if pinned}
			<Button size="sm" class="mt-3" onclick={onfollow}>Follow the active step</Button>
		{:else}
			<p class="mt-3 text-caption text-muted">
				Following the active step. Select a step to pin it here.
			</p>
		{/if}
	{/if}

	{#if node.visual === 'retry'}
		<Notice variant="warning" class="mt-3">
			<!-- The sender follows `reason` (EVENTS.md §4 loop.retry), not the node: the planner retries both ways. -->
			<span class="[overflow-wrap:anywhere]">
				{#if node.retryReason === 'invalid_plan'}
					<strong class="font-semibold">{PLAIN_NAMES.plan_check} sent this step back:</strong>
					{node.retryFeedback}.
				{:else if node.retryReason === 'quote_not_found'}
					<strong class="font-semibold">{PLAIN_NAMES.evidence_check} sent this step back:</strong>
					a quote isn't in the transcript.
				{:else}
					<strong class="font-semibold"
						>The AI model didn't answer, and the applicant pressed Retry.</strong
					>
				{/if}
				Attempt {node.attempt} of {node.maxAttempts} starts next.
			</span>
		</Notice>
	{:else if node.defaultedVerdict}
		<Notice variant="warning" class="mt-3">
			{PLAIN_NAMES.judge} failed after its retry, so the run went on with the safe default verdict: sufficient.
		</Notice>
	{/if}

	{#if isGate}
		<p class="mt-3 text-body-sm text-muted">
			{#if node.visual === 'gate'}
				Scoring is done. The application is waiting for your decision.
			{:else}
				This step records no events. It opens after {PLAIN_NAMES.evidence_check} passes, and you decide
				on the application review page.
			{/if}
		</p>
		{#if applicationId}
			<a
				href={resolve('/dashboard/(recruiter)/applications/[applicationId]', { applicationId })}
				class="mt-2 inline-block rounded-sm text-body-sm font-medium text-brand-strong hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
				>Open the application review →</a
			>
		{/if}
	{:else if node.visual === 'idle'}
		<p class="mt-3 text-body-sm text-muted">Not run yet.</p>
	{:else if node.visual === 'skipped'}
		<p class="mt-3 text-body-sm text-muted">
			Skipped: the run ended before this step ({node.skipReason}).
		</p>
	{/if}

	{#if !isGate && node.runs > 0}
		<dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-sm">
			<dt class="text-muted">Attempt</dt>
			<dd class="text-body">
				{node.attempt ?? 1}{#if node.maxAttempts}&nbsp;of {node.maxAttempts}{/if}
			</dd>
			{#if node.runs > 1}
				<dt class="text-muted">Runs so far</dt>
				<dd class="text-body">{node.runs}</dd>
			{/if}
			{#if !isCode && node.tokensIn !== null && node.tokensOut !== null}
				<dt class="text-muted">Tokens</dt>
				<dd class="font-mono text-body">
					{formatCount(node.tokensIn)} in · {formatCount(node.tokensOut)} out
				</dd>
			{/if}
			<dt class="text-muted">Duration</dt>
			<dd class="font-mono text-body">
				{node.visual === 'running'
					? 'running…'
					: node.durationMs !== null
						? formatDuration(node.durationMs)
						: '—'}
			</dd>
			{#if !isCode && node.costUsd !== null}
				<dt class="text-muted">Cost</dt>
				<dd class="font-mono text-body">{formatNodeCost(node.costUsd)}</dd>
			{/if}
			{#if node.inputSummary}
				<dt class="text-muted">Input</dt>
				<dd class="[overflow-wrap:anywhere] text-body">{node.inputSummary}</dd>
			{/if}
			{#if node.outputSummary}
				<dt class="text-muted">Last output</dt>
				<dd class="[overflow-wrap:anywhere] text-body">{node.outputSummary}</dd>
			{/if}
			{#if node.error}
				<dt class="text-muted">Error</dt>
				<dd class="font-mono [overflow-wrap:anywhere] text-danger-text">{node.error}</dd>
			{/if}
		</dl>
	{/if}
</section>
