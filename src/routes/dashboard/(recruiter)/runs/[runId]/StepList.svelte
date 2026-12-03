<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import {
		NODE_KIND,
		PLAIN_NAMES,
		RUN_ORDER,
		TAG_LABELS,
		TAG_STYLES
	} from '$lib/components/graph-copy';
	import { statusLabel, VISUAL_ICONS, VISUAL_STYLES } from '$lib/components/graph-layout';
	import type { NodeId } from '$lib/server/api/types';
	import type { RunState } from '$lib/stores/graph';
	import NodeDetail from './NodeDetail.svelte';

	type Props = {
		run: RunState;
		/** The application the recruiter came from, for the human gate's link. */
		applicationId: string | null;
	};

	let { run, applicationId }: Props = $props();
	let expanded = $state<NodeId | null>(null);
	// A run recorded before authenticity or fluency existed has fewer steps.
	const steps = $derived(RUN_ORDER.filter((id) => id in run.nodes));
	const rows: Partial<Record<NodeId, HTMLButtonElement>> = {};

	/** Shows a step picked elsewhere (an event row): expands it and moves focus to its row. */
	export function reveal(id: NodeId) {
		expanded = id;
		rows[id]?.focus();
	}
</script>

<!-- Phones: the graph as a list in run order; each row expands its step's detail in place. -->
<ul class="divide-y divide-line">
	{#each steps as id (id)}
		{@const node = run.nodes[id]}
		{@const kind = NODE_KIND[id]}
		{@const label = statusLabel(node)}
		{@const Icon = VISUAL_ICONS[node.type === 'human_gate' ? 'gate' : node.visual]}
		{@const open = expanded === id}
		<li>
			<button
				bind:this={rows[id]}
				type="button"
				aria-expanded={open}
				aria-controls={open ? `step-${id}` : undefined}
				aria-label="{PLAIN_NAMES[id]}, {TAG_LABELS[kind]}, {label}"
				onclick={() => (expanded = open ? null : id)}
				class="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left outline-hidden hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
			>
				<Icon
					size={18}
					aria-hidden="true"
					class={[
						VISUAL_STYLES[node.visual].text,
						'shrink-0',
						node.visual === 'running' && 'motion-safe:animate-spin'
					]}
				/>
				<span class="min-w-0 flex-1">
					<span class="block truncate text-[15px] font-semibold text-ink">{PLAIN_NAMES[id]}</span>
					<span class="block truncate text-caption">
						<span class={['font-semibold', TAG_STYLES[kind].text]}>{TAG_LABELS[kind]}</span>
						<span class="text-muted">· <span class="font-mono">{id}</span></span>
					</span>
				</span>
				<StatusBadge status={node.visual} {label} />
				<ChevronDown
					size={18}
					aria-hidden="true"
					class={['shrink-0 text-muted transition-transform', open && 'rotate-180']}
				/>
			</button>
			{#if open}
				<div id="step-{id}">
					<NodeDetail {node} pinned={false} {applicationId} onfollow={() => {}} inline />
				</div>
			{/if}
		</li>
	{/each}
</ul>
