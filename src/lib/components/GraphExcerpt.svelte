<script lang="ts" module>
	import type { NodeId } from '$lib/server/api/types';
	import type { NodeVisual } from '$lib/stores/graph';

	type Step = { id: NodeId; visual: NodeVisual; label: string; badge?: string };

	/** One run, paused while the scorer retries after a failed evidence check (landing, client#130). */
	const STEPS: Step[] = [
		{ id: 'planner', visual: 'passed', label: 'Passed' },
		{ id: 'plan_check', visual: 'passed', label: 'Passed' },
		{ id: 'interviewer', visual: 'passed', label: 'Passed' },
		{ id: 'judge', visual: 'passed', label: 'Passed' },
		{ id: 'guard', visual: 'passed', label: 'Passed' },
		{ id: 'scorer', visual: 'retry', label: 'Retry 2/3', badge: '×2' },
		{ id: 'evidence_check', visual: 'running', label: 'Running' },
		{ id: 'authenticity', visual: 'idle', label: 'Idle' },
		{ id: 'fluency', visual: 'idle', label: 'Idle' },
		{ id: 'recruiter_gate', visual: 'idle', label: 'Idle' }
	];

	/** The phone list: the five steps that tell the story. */
	const PHONE_STEPS: readonly NodeId[] = [
		'planner',
		'interviewer',
		'scorer',
		'evidence_check',
		'recruiter_gate'
	];

	const TAKEN = new Set([
		'planner>plan_check',
		'plan_check>interviewer',
		'interviewer>judge',
		'judge>guard',
		'guard>interviewer',
		'guard>scorer',
		'evidence_check>scorer'
	]);
	const LATEST = 'scorer>evidence_check';
	const RETRY_PATHS = new Set([
		'planner>planner',
		'plan_check>planner',
		'interviewer>interviewer',
		'evidence_check>scorer'
	]);
	// Edges only older runs draw (graph-layout.ts) stay out of the excerpt.
	const LEGACY = new Set(['authenticity>recruiter_gate', 'evidence_check>recruiter_gate']);
</script>

<script lang="ts">
	import StatusBadge from './StatusBadge.svelte';
	import { edgeLabelWords, NODE_KIND, PLAIN_NAMES, TAG_LABELS, TAG_STYLES } from './graph-copy';
	import {
		CANVAS_HEIGHT,
		CANVAS_WIDTH,
		EDGE_GEOMETRY,
		NODE_HEIGHT,
		NODE_POSITIONS,
		NODE_WIDTH,
		VISUAL_ICONS,
		VISUAL_STYLES
	} from './graph-layout';

	const edges = Object.entries(EDGE_GEOMETRY)
		.filter(([id]) => !LEGACY.has(id))
		.map(([id, geometry]) => ({
			id,
			geometry,
			state: id === LATEST ? 'latest' : TAKEN.has(id) ? 'taken' : 'idle',
			retry: RETRY_PATHS.has(id)
		}));
	const byId = new Map(STEPS.map((step) => [step.id, step]));
	// Room around each node for its tag (top −10px) and retry badge (top right −8px).
	const PAD = 12;
</script>

<!-- Desktop: a static excerpt of the K-R5 graph (DESIGN.md §3 Graph node and edge). -->
<svg
	viewBox="0 0 {CANVAS_WIDTH} {CANVAS_HEIGHT}"
	class="hidden h-auto w-full sm:block"
	role="presentation"
>
	<defs>
		{#each ['idle', 'retry', 'taken'] as kind (kind)}
			<marker
				id="excerpt-arrow-{kind}"
				viewBox="0 0 10 10"
				refX="9"
				refY="5"
				markerWidth="8"
				markerHeight="8"
				markerUnits="userSpaceOnUse"
				orient="auto-start-reverse"
			>
				<path d="M0,0 L10,5 L0,10 z" class="excerpt-head" data-kind={kind} />
			</marker>
		{/each}
	</defs>
	{#each edges as edge (edge.id)}
		<path
			d={edge.geometry.path}
			fill="none"
			class="excerpt-edge"
			data-state={edge.state}
			data-retry={edge.retry}
			marker-end="url(#excerpt-arrow-{edge.state !== 'idle'
				? 'taken'
				: edge.retry
					? 'retry'
					: 'idle'})"
		/>
		<foreignObject
			x={edge.geometry.labelX - 90}
			y={edge.geometry.labelY - 11}
			width="180"
			height="22"
		>
			<div class="flex h-full items-center justify-center">
				<span
					class="rounded-full border border-line bg-card px-2 text-caption leading-[18px] whitespace-nowrap text-muted"
					>{edgeLabelWords(edge.geometry.label)}</span
				>
			</div>
		</foreignObject>
	{/each}
	{#each STEPS as step (step.id)}
		{@const position = NODE_POSITIONS[step.id]}
		{@const kind = NODE_KIND[step.id]}
		{@const style = VISUAL_STYLES[step.visual]}
		{@const Icon = VISUAL_ICONS[step.visual]}
		<foreignObject
			x={position.x - PAD}
			y={position.y - PAD}
			width={NODE_WIDTH + PAD * 2}
			height={NODE_HEIGHT + PAD * 2}
		>
			<div class="p-3">
				<div class="relative h-16 w-[200px] rounded-panel bg-card shadow-card">
					<div
						class={[
							'flex h-full flex-col justify-center gap-0.5 rounded-panel px-3',
							style.box,
							kind === 'code' && 'border-dashed'
						]}
					>
						<span class="flex items-center gap-1.5">
							<Icon size={16} class={[style.text, 'shrink-0']} />
							<span class="min-w-0 flex-1 truncate text-body-sm font-semibold text-ink"
								>{PLAIN_NAMES[step.id]}</span
							>
						</span>
						<span
							class={['truncate text-caption', step.visual === 'idle' ? 'text-muted' : 'text-body']}
						>
							<span class={['font-semibold', style.text]}>{step.label}</span>
							· <span class="font-mono">{step.id}</span>
						</span>
					</div>
					<span
						class={[
							'absolute -top-2.5 left-3 inline-flex h-[18px] items-center rounded-badge border px-1.5 text-caption leading-none font-semibold whitespace-nowrap',
							TAG_STYLES[kind].tag
						]}>{TAG_LABELS[kind]}</span
					>
					{#if step.badge}
						<span
							class="absolute -top-2 -right-2 rounded-full border border-warning bg-warning-tint px-1.5 font-mono text-caption text-warning-text"
							>{step.badge}</span
						>
					{/if}
				</div>
			</div>
		</foreignObject>
	{/each}
</svg>

<!-- Phones: the K-R5 Steps list look, five rows. -->
<ul class="divide-y divide-line sm:hidden">
	{#each PHONE_STEPS as id (id)}
		{@const step = byId.get(id)!}
		<li class="flex items-center justify-between gap-3 py-3">
			<span class="min-w-0">
				<span class="block truncate text-body-sm font-semibold text-ink">{PLAIN_NAMES[id]}</span>
				<span class="block truncate font-mono text-caption text-muted">{id}</span>
			</span>
			<StatusBadge status={step.visual} label={step.label} />
		</li>
	{/each}
</ul>

<style>
	/* DESIGN.md §3 Graph edge, as GraphEdge.svelte draws it, without the animation. */
	.excerpt-edge {
		stroke: var(--color-line-strong);
		stroke-width: 1.5px;
	}
	.excerpt-edge[data-retry='true'] {
		stroke: var(--color-warning);
		stroke-dasharray: 6 4;
	}
	.excerpt-edge[data-state='taken'] {
		stroke: var(--color-brand-strong);
		stroke-width: 2px;
	}
	.excerpt-edge[data-state='latest'] {
		stroke: var(--color-brand-strong);
		stroke-width: 3px;
		stroke-dasharray: none;
	}
	.excerpt-head {
		fill: var(--color-line-strong);
	}
	.excerpt-head[data-kind='retry'] {
		fill: var(--color-warning);
	}
	.excerpt-head[data-kind='taken'] {
		fill: var(--color-brand-strong);
	}
</style>
