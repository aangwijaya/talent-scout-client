<script lang="ts">
	import type { NodeId } from '$lib/server/api/types';
	import { NODE_KIND, PLAIN_NAMES, TAG_LABELS, edgeLabelWords } from './graph-copy';
	import {
		ARROW_TIP,
		CANVAS_HEIGHT,
		CANVAS_WIDTH,
		EDGE_GEOMETRY,
		NODE_POSITIONS
	} from './graph-layout';
	import { stepNumber, type GraphLine, type GraphStep } from './graph-replay';

	type Props = {
		steps: GraphStep[];
		lines: GraphLine[];
		current: NodeId | null;
		selected: NodeId | null;
		onselect: (id: NodeId) => void;
	};

	let { steps, lines, current, selected, onselect }: Props = $props();

	const id = $props.id();
	const ORDER = { idle: 0, taken: 1, latest: 2 };
	// The latest line is drawn last, so no other line covers it.
	const drawn = $derived(
		lines
			.filter((line) => line.id in EDGE_GEOMETRY)
			.toSorted((a, b) => ORDER[a.state] - ORDER[b.state])
	);

	const spoken = (step: GraphStep) =>
		[
			`Step ${stepNumber(steps, step.id)} ${PLAIN_NAMES[step.id]} ${step.status}`,
			TAG_LABELS[NODE_KIND[step.id]],
			(step.attempt ?? 1) > 1 ? `attempt ${step.attempt}` : null
		]
			.filter(Boolean)
			.join(', ');
</script>

<div
	role="region"
	aria-label="Graph of the run. The event list is a text version."
	class="canvas"
	style:aspect-ratio="{CANVAS_WIDTH} / {CANVAS_HEIGHT}"
>
	<svg viewBox="0 0 {CANVAS_WIDTH} {CANVAS_HEIGHT}" aria-hidden="true" class="absolute inset-0">
		<defs>
			{#each ['idle', 'taken', 'latest'] as state (state)}
				<marker
					id="{id}-{state}"
					viewBox="0 0 14 14"
					markerWidth="14"
					markerHeight="14"
					refX={14 - ARROW_TIP}
					refY="7"
					orient="auto"
					markerUnits="userSpaceOnUse"
				>
					<path d="M0 0L14 7L0 14Z" class={['arrow', state]} />
				</marker>
			{/each}
		</defs>
		{#each drawn as line (line.id)}
			{@const { path, label, labelX, labelY } = EDGE_GEOMETRY[line.id]}
			<path
				d={path}
				data-edge={line.id}
				data-state={line.state}
				data-retry={line.retry}
				marker-end="url(#{id}-{line.state})"
				class={['line', line.state, line.retry && 'retry']}
			/>
			<text x={labelX} y={labelY} class={['label', line.state]}>{edgeLabelWords(label)}</text>
		{/each}
	</svg>

	{#each steps as step (step.id)}
		{@const { x, y } = NODE_POSITIONS[step.id]}
		{@const shape = NODE_KIND[step.id]}
		<button
			type="button"
			data-step={step.id}
			data-shape={shape}
			data-state={step.visual}
			aria-label={spoken(step)}
			aria-current={step.id === current ? 'step' : undefined}
			aria-pressed={step.id === selected}
			onclick={() => onselect(step.id)}
			class="station"
			style:left="{(x / CANVAS_WIDTH) * 100}%"
			style:top="{((y - 42) / CANVAS_HEIGHT) * 100}%"
		>
			<span class="shape">
				<svg viewBox="-42 -42 84 84" aria-hidden="true">
					{#if shape === 'ai'}
						<circle r="31" />
					{:else if shape === 'code'}
						<rect x="-31" y="-31" width="62" height="62" />
					{:else}
						<path d="M0 -40L40 0L0 40L-40 0Z" />
					{/if}
				</svg>
				<span data-number class="number">{stepNumber(steps, step.id)}</span>
			</span>
			<span class="name">{PLAIN_NAMES[step.id]}</span>
			<span class="status">{step.status}</span>
		</button>
	{/each}
</div>

<style>
	/* One canvas unit, from the width of the nearest container: the plot around this drawing. */
	.canvas {
		--u: calc(100cqw / 1240);
		position: relative;
		width: 100%;
		color: var(--color-paper);
	}
	.line {
		fill: none;
		stroke: var(--color-lilac-mist);
		stroke-width: 3;
	}
	.line.taken {
		stroke: var(--color-paper);
		stroke-width: 4;
	}
	.line.latest {
		stroke: var(--color-lemon-zest);
		stroke-width: 5;
	}
	.line.retry {
		stroke-dasharray: 7 6;
	}
	.arrow {
		fill: var(--color-lilac-mist);
	}
	.arrow.taken {
		fill: var(--color-paper);
	}
	.arrow.latest {
		fill: var(--color-lemon-zest);
	}
	.label {
		fill: var(--color-paper);
		font-size: 17px;
		font-weight: 500;
		text-anchor: middle;
	}
	.label.latest {
		fill: var(--color-lemon-zest);
		font-weight: 750;
	}
	.station {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: calc(168 * var(--u));
		height: calc(142 * var(--u));
		transform: translateX(-50%);
		cursor: pointer;
	}
	.shape {
		position: relative;
		flex: none;
		width: calc(84 * var(--u));
		height: calc(84 * var(--u));
	}
	.shape svg {
		width: 100%;
		height: 100%;
		fill: var(--color-paper);
		stroke: var(--color-paper);
		stroke-width: 3;
	}
	.number {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--color-obsidian);
		font-size: calc(25 * var(--u));
		font-weight: 750;
		letter-spacing: -0.04em;
	}
	.name {
		margin-top: calc(3 * var(--u));
		font-size: calc(25 * var(--u));
		font-weight: 660;
		line-height: calc(30 * var(--u));
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.station:hover .name,
	.station[aria-pressed='true'] .name,
	.station[aria-current] .name {
		text-decoration: underline;
		text-underline-offset: 0.14em;
	}
	.status {
		font-family: var(--font-mono);
		font-size: calc(18 * var(--u));
		font-weight: 600;
		line-height: calc(24 * var(--u));
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.station:is(
		[data-state='idle'],
		[data-state='skipped'],
		[data-state='gate'],
		[data-state='retry']
	) {
		.shape svg {
			fill: var(--color-obsidian);
		}
		.number {
			color: inherit;
		}
	}
	.station[data-state='skipped'] .shape svg {
		stroke-dasharray: 9 6;
	}
	.station[data-state='failed'] .shape svg {
		fill: var(--color-blush);
		stroke: var(--color-blush);
	}
	.station[data-state='retry'] {
		color: var(--color-lemon-zest);
	}
	.station[data-state='retry'] .shape svg {
		stroke: var(--color-lemon-zest);
	}
	.station[data-state][aria-current] {
		color: var(--color-lemon-zest);
		.shape svg {
			fill: var(--color-lemon-zest);
			stroke: var(--color-lemon-zest);
		}
		.number {
			color: var(--color-obsidian);
		}
	}
</style>
