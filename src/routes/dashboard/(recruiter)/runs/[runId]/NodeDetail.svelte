<script lang="ts">
	import { resolve } from '$app/paths';
	import Notice from '$lib/components/Notice.svelte';
	import { NODE_DESCRIPTIONS, PLAIN_NAMES } from '$lib/components/graph-copy';
	import {
		NODE_TYPE_LABELS,
		formatCount,
		formatDuration,
		formatNodeCost,
		shortModel
	} from '$lib/components/graph-layout';
	import type { NodeState } from '$lib/stores/graph';

	type Props = {
		node: NodeState;
		/** The application the recruiter came from (`?from=`), for the human gate's link. */
		applicationId: string | null;
	};

	let { node, applicationId }: Props = $props();

	const isCode = $derived(node.type === 'code');
	const isGate = $derived(node.type === 'human_gate');

	/** Short facts share a line; `wide` ones hold sentences. */
	const facts = $derived.by(() => {
		if (isGate || node.runs === 0) return [];
		const attempt = `${node.attempt ?? 1}${node.maxAttempts ? ` of ${node.maxAttempts}` : ''}`;
		const duration =
			node.visual === 'running'
				? 'running…'
				: node.durationMs !== null
					? formatDuration(node.durationMs)
					: '—';
		const all: { label: string; value: string | null | false; wide?: boolean; error?: boolean }[] =
			[
				{ label: 'Attempt', value: attempt },
				{ label: 'Runs so far', value: node.runs > 1 && String(node.runs) },
				{ label: 'Duration', value: duration },
				{ label: 'Cost', value: !isCode && node.costUsd !== null && formatNodeCost(node.costUsd) },
				{
					label: 'Tokens',
					value:
						!isCode &&
						node.tokensIn !== null &&
						node.tokensOut !== null &&
						`${formatCount(node.tokensIn)} in · ${formatCount(node.tokensOut)} out`
				},
				{ label: 'Input', value: node.inputSummary, wide: true },
				{ label: 'Last output', value: node.outputSummary, wide: true },
				{ label: 'Error', value: node.error, wide: true, error: true }
			];
		return all.filter(({ value }) => value);
	});
</script>

<div class="mt-1 text-[15px] leading-[1.45] [overflow-wrap:anywhere]">
	<p>{NODE_DESCRIPTIONS[node.id]}</p>
	<p class="font-mono text-[13px] text-swiss-muted">
		{node.id} · {NODE_TYPE_LABELS[node.type]} · {isCode || isGate
			? 'no model'
			: node.model
				? shortModel(node.model)
				: '—'}
	</p>

	{#if node.visual === 'retry'}
		<Notice variant="warning" class="mt-2">
			<!-- The sender follows `reason` (EVENTS.md §4 loop.retry), not the node: the planner retries both ways. -->
			<span>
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
		<Notice variant="warning" class="mt-2">
			{PLAIN_NAMES.judge} failed after its retry, so the run went on with the safe default verdict: sufficient.
		</Notice>
	{/if}

	{#if isGate}
		<p class="mt-2">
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
				class="inline-flex min-h-11 items-center font-semibold text-swiss-brand underline underline-offset-2 hover:no-underline"
				>Open the application review →</a
			>
		{/if}
	{:else if node.visual === 'idle'}
		<p class="mt-2">Not run yet.</p>
	{:else if node.visual === 'skipped'}
		<p class="mt-2">Skipped: the run ended before this step ({node.skipReason}).</p>
	{/if}

	{#if facts.length > 0}
		<dl class="mt-2 flex flex-wrap gap-x-5 gap-y-1 border-t border-swiss-line pt-2">
			{#each facts as { label, value, wide, error } (label)}
				<div class={['flex gap-x-2', wide && 'w-full']}>
					<dt class="shrink-0 text-swiss-muted">{label}</dt>
					<dd class={['min-w-0', error ? 'font-mono text-swiss-danger-text' : 'font-medium']}>
						{value}
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
</div>
