<script lang="ts" module>
	import type { NodeId } from '$lib/server/api/types';
	import type { NodeState } from '$lib/stores/graph';

	export type GraphNodeData = {
		node: NodeState;
		selected: boolean;
		onselect: (id: NodeId) => void;
	};
</script>

<script lang="ts">
	import { Handle, Position } from '@xyflow/svelte';
	import { NODE_KIND, PLAIN_NAMES, TAG_LABELS, TAG_STYLES } from './graph-copy';
	import { statusLabel, VISUAL_ICONS, VISUAL_STYLES } from './graph-layout';

	let { data }: { data: GraphNodeData } = $props();

	const node = $derived(data.node);
	const isCode = $derived(node.type === 'code');
	const label = $derived(statusLabel(node));
	const kind = $derived(NODE_KIND[node.id]);
	const tag = $derived(TAG_LABELS[kind]);
	const onTint = $derived(node.visual !== 'idle' && node.visual !== 'gate');
	const style = $derived(VISUAL_STYLES[node.visual]);
	const Icon = $derived(VISUAL_ICONS[node.type === 'human_gate' ? 'gate' : node.visual]);
	const ariaLabel = $derived(
		[PLAIN_NAMES[node.id], tag, label, node.retryBadge ? `attempt ${node.retryBadge}` : null]
			.filter(Boolean)
			.join(', ')
	);
</script>

<Handle type="target" position={Position.Left} class="!invisible" />
<Handle type="source" position={Position.Right} class="!invisible" />
<button
	type="button"
	aria-pressed={data.selected}
	aria-label={ariaLabel}
	onclick={() => data.onselect(node.id)}
	class={[
		'relative block h-16 w-[200px] cursor-pointer rounded-panel bg-card text-left shadow-card outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
		data.selected && 'ring-2 ring-ink ring-offset-2'
	]}
>
	<span
		class={[
			'flex h-full flex-col justify-center gap-0.5 rounded-panel px-3',
			style.box,
			isCode && 'border-dashed'
		]}
	>
		<span class="flex items-center gap-1.5">
			<Icon
				size={16}
				aria-hidden="true"
				class={[style.text, 'shrink-0', node.visual === 'running' && 'motion-safe:animate-spin']}
			/>
			<span class="min-w-0 flex-1 truncate text-body-sm font-semibold text-ink"
				>{PLAIN_NAMES[node.id]}</span
			>
		</span>
		<!-- `muted` fails AA on the warning and danger tints (DESIGN.md §2.1), so tinted nodes use `body`. -->
		<span class={['truncate text-caption', onTint ? 'text-body' : 'text-muted']}>
			<span class={['font-semibold', style.text]}>{label}</span>
			· <span class="font-mono">{node.id}</span>
		</span>
	</span>
	<span
		aria-hidden="true"
		class={[
			'absolute -top-2.5 left-3 inline-flex h-[18px] items-center rounded-[6px] border px-1.5 text-caption leading-none font-semibold whitespace-nowrap',
			TAG_STYLES[kind].tag
		]}>{tag}</span
	>
	{#if node.retryBadge}
		<span
			class="absolute -top-2 -right-2 rounded-full border border-warning bg-warning-tint px-1.5 font-mono text-caption text-warning-text"
			aria-hidden="true">×{node.retryBadge}</span
		>
	{/if}
</button>
