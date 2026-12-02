<script lang="ts">
	import { SvelteFlow, type Edge, type Node } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/base.css';
	import Check from '@lucide/svelte/icons/check';
	import Circle from '@lucide/svelte/icons/circle';
	import Loader from '@lucide/svelte/icons/loader';
	import Minus from '@lucide/svelte/icons/minus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';
	import type { NodeId } from '$lib/server/api/types';
	import type { RunState } from '$lib/stores/graph';
	import GraphEdge, { type GraphEdgeData } from './GraphEdge.svelte';
	import GraphNode, { type GraphNodeData } from './GraphNode.svelte';
	import {
		CANVAS_HEIGHT,
		CANVAS_WIDTH,
		EDGE_GEOMETRY,
		NODE_HEIGHT,
		NODE_POSITIONS,
		NODE_WIDTH
	} from './graph-layout';
	import { edgeLabelWords, graphScale } from './graph-copy';

	type Props = {
		run: RunState;
		selectedId: NodeId | null;
		onselect: (id: NodeId) => void;
		/** Phones: a small overview map, hidden from assistive tech; the Steps list carries it. */
		decorative?: boolean;
	};

	let { run, selectedId, onselect, decorative = false }: Props = $props();

	// SSR has no width: render at 100% until the column is measured.
	let width = $state(CANVAS_WIDTH);
	const scale = $derived(graphScale(width));

	const nodeTypes = { status: GraphNode };
	const edgeTypes = { fixed: GraphEdge };

	const nodes = $derived(
		Object.values(run.nodes).map((node): Node<GraphNodeData> => ({
			id: node.id,
			type: 'status',
			position: NODE_POSITIONS[node.id],
			width: NODE_WIDTH,
			height: NODE_HEIGHT,
			data: { node, selected: node.id === selectedId, onselect },
			draggable: false,
			connectable: false,
			selectable: false
		}))
	);
	const edges = $derived(
		run.edges.flatMap((edge): Edge<GraphEdgeData>[] => {
			const geometry = EDGE_GEOMETRY[edge.id];
			if (!geometry) return [];
			return [
				{
					id: edge.id,
					source: edge.from,
					target: edge.to,
					type: 'fixed',
					data: {
						geometry: { ...geometry, label: edgeLabelWords(geometry.label) },
						taken: edge.taken,
						latest: edge.id === run.latestEdgeId,
						retryPath: edge.retryPath
					},
					selectable: false,
					focusable: false
				}
			];
		})
	);

	const legend = [
		{ label: 'Idle', icon: Circle, chip: 'border-line', icn: 'text-helper' },
		{
			label: 'Running',
			icon: Loader,
			chip: 'border-brand-strong bg-wash',
			icn: 'text-brand-strong'
		},
		{
			label: 'Passed',
			icon: Check,
			chip: 'border-success bg-success-tint',
			icn: 'text-success-text'
		},
		{
			label: 'Retry',
			icon: RotateCcw,
			chip: 'border-dashed border-warning bg-warning-tint',
			icn: 'text-warning-text'
		},
		{ label: 'Failed', icon: X, chip: 'border-danger bg-danger-tint', icn: 'text-danger-text' },
		{
			label: 'Skipped',
			icon: Minus,
			chip: 'border-dashed border-line-strong bg-subtle',
			icn: 'text-muted'
		}
	];
	const lines = [
		{ label: 'Not taken yet', cls: 'border-line-strong border-t-[1.5px]' },
		{ label: 'Taken', cls: 'border-brand-strong border-t-2' },
		{ label: 'Latest', cls: 'border-brand-strong border-t-[3px]' },
		{ label: 'Retry path', cls: 'border-warning border-t-2 border-dashed' }
	];
</script>

<!-- Scaled to fit the column, never above 100%, so the page never scrolls sideways. -->
<div
	role={decorative ? undefined : 'region'}
	aria-label={decorative ? undefined : 'Graph of the run. The event list is a text version.'}
	aria-hidden={decorative ? 'true' : undefined}
	inert={decorative}
	bind:clientWidth={width}
	class="overflow-hidden"
	style:height="{CANVAS_HEIGHT * scale}px"
>
	<div
		class="mx-auto origin-top-left"
		style:width="{CANVAS_WIDTH}px"
		style:height="{CANVAS_HEIGHT}px"
		style:transform={scale < 1 ? `scale(${scale})` : undefined}
	>
		<SvelteFlow
			{nodes}
			{edges}
			{nodeTypes}
			{edgeTypes}
			initialViewport={{ x: 0, y: 0, zoom: 1 }}
			proOptions={{ hideAttribution: true }}
			minZoom={1}
			maxZoom={1}
			translateExtent={[
				[0, 0],
				[CANVAS_WIDTH, CANVAS_HEIGHT]
			]}
			nodesDraggable={false}
			nodesConnectable={false}
			elementsSelectable={false}
			nodesFocusable={false}
			edgesFocusable={false}
			zoomOnScroll={false}
			zoomOnPinch={false}
			zoomOnDoubleClick={false}
			preventScrolling={false}
			style="background: transparent"
		/>
	</div>
</div>

{#if !decorative}
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 pb-4 text-caption text-muted">
		{#each legend as item (item.label)}
			<span class="inline-flex items-center gap-1 rounded-full bg-card">
				<span class={['inline-flex items-center gap-1 rounded-full border px-2', item.chip]}>
					<item.icon size={12} aria-hidden="true" class={item.icn} />
					{item.label}
				</span>
			</span>
		{/each}
		{#each lines as line (line.label)}
			<span class="inline-flex items-center gap-1.5">
				<span class={['inline-block w-6', line.cls]} aria-hidden="true"></span>
				{line.label}
			</span>
		{/each}
	</div>
{/if}
