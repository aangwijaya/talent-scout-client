<script lang="ts">
	import type { NodeId } from '$lib/server/api/types';
	import { edgeId } from '$lib/stores/graph';
	import { NODE_KIND, PLAIN_NAMES, edgeLabelWords } from './graph-copy';
	import {
		momentEdges,
		stepNumber,
		type GraphLine,
		type GraphStep,
		type Moment
	} from './graph-replay';

	let {
		steps,
		lines,
		moments,
		position,
		only,
		onfilter
	}: {
		steps: GraphStep[];
		lines: GraphLine[];
		moments: Moment[];
		position: number;
		only: NodeId | null;
		onfilter: (id: NodeId) => void;
	} = $props();

	const current = $derived(moments[position - 1]);
	const active = $derived(current?.edge && edgeId(current.edge.from, current.edge.to));
	// Alternate direction so consecutive steps share a side, even in older, shorter runs.
	const column = (i: number) => (i % 4 === 0 || i % 4 === 3 ? 0 : 1);
	const row = (i: number) => Math.floor(i / 2);
	const x = (i: number) => (column(i) ? 75 : 25);
	const y = (i: number) => row(i) * 100 + 50;
	function path(a: number, b: number) {
		const start = `M${x(a)} ${y(a)}`;
		if (a < b) return `${start} L${x(b)} ${y(b)}`;
		if (a === b) return `${start} c-28 -60 28 -60 0 0`;
		// Return paths travel between rows, clear of the names.
		const lane = (i: number) => x(i) + (column(i) ? 10 : -10);
		return `M${lane(a)} ${y(a)} V${row(a) * 100} H${lane(b)} V${y(b)}`;
	}

	const edges = $derived.by(() => {
		const recorded = new Map(momentEdges(moments).map((edge) => [edge.id, edge]));
		return lines.flatMap(({ id, state }) => {
			const a = steps.findIndex((step) => id.startsWith(step.id + '>'));
			const b = steps.findIndex((step) => id.endsWith('>' + step.id));
			if (a < 0 || b < 0) return [];
			const event = recorded.get(id);
			// The sample drawing also reserves space for retries outside its story.
			if (b <= a && !event) return [];
			return [
				{
					id,
					state: state === 'idle' ? 'idle' : 'taken',
					d: path(a, b),
					back: b <= a,
					from: steps[a].id,
					to: steps[b].id,
					label: event ? edgeLabelWords(event.labels.join(' · ')) : ''
				}
			];
		});
	});

	let viewport: HTMLDivElement;
	let height = $state(0);
	// When large type or a short screen limits the map, move only its own viewport.
	$effect(() => {
		if (!height || !current) return;
		const button = viewport.querySelector<HTMLButtonElement>('[aria-current]');
		if (button)
			viewport.scrollTop = button.offsetTop + (button.offsetHeight - viewport.clientHeight) / 2;
	});
</script>

<div class="map bg-obsidian px-3 py-2 [overflow-wrap:anywhere] text-paper">
	{#if current}
		<p class="text-[15px] font-bold text-lemon-zest">
			Step {stepNumber(steps, current.step)} · {PLAIN_NAMES[current.step]}
		</p>
	{/if}
	<p class="hint text-[14px]">Choose a step to filter history.</p>
	<div bind:this={viewport} class="viewport overflow-y-auto">
		<div bind:clientHeight={height} class="relative">
			<svg
				aria-hidden="true"
				class="absolute inset-0 size-full"
				viewBox="0 0 100 {Math.ceil(steps.length / 2) * 100}"
				preserveAspectRatio="none"
			>
				{#each edges as edge (edge.id)}
					<path
						d={edge.d}
						stroke-dasharray={edge.back ? '5 3' : undefined}
						fill="none"
						vector-effect="non-scaling-stroke"
						data-edge={edge.id}
						data-state={edge.state}
						data-active-edge={active === edge.id ? edge.id : undefined}
						class={[
							active === edge.id ? 'stroke-lemon-zest stroke-[3]' : 'stroke-swiss-line stroke-2',
							edge.state === 'idle' && 'opacity-35',
							'motion-safe:transition-colors'
						]}
					/>
				{/each}
			</svg>
			<ol data-steps class="relative grid auto-rows-fr grid-cols-2 gap-x-6">
				{#each steps as { id, status, visual }, i (id)}
					<li
						style:grid-column={column(i) + 1}
						style:grid-row={row(i) + 1}
						class="grid items-center py-2"
					>
						<button
							type="button"
							aria-pressed={only === id}
							aria-current={id === current?.step ? 'step' : undefined}
							title="{PLAIN_NAMES[id]} · {status}"
							onclick={() => onfilter(id)}
							class="flex min-h-[44px] cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 bg-obsidian px-1 text-left text-[14px] leading-tight font-semibold -outline-offset-2 focus-visible:!outline-lemon-zest"
						>
							<span
								data-kind={NODE_KIND[id]}
								class={[
									'grid size-[2.3em] place-items-center border-2 text-[15px] font-bold tabular-nums',
									only === id && 'outline-2 outline-offset-2 outline-paper',
									id === current?.step
										? 'border-lemon-zest bg-lemon-zest text-obsidian'
										: visual === 'idle'
											? 'border-paper bg-obsidian'
											: 'border-paper bg-paper text-obsidian'
								]}><b>{stepNumber(steps, id)}</b></span
							>
							<span
								class={[
									'min-w-0 flex-[1_1_5em]',
									id === current?.step && 'text-lemon-zest underline underline-offset-2'
								]}
								>{PLAIN_NAMES[id]}<span class="sr-only lg:not-sr-only lg:block lg:font-normal">
									{status}</span
								></span
							>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	</div>
	<div class="flex flex-wrap justify-between gap-x-3 text-[14px]">
		{#each edges.filter((edge) => edge.back) as edge (edge.id)}
			<span class={['first-letter:uppercase', active === edge.id && 'font-bold text-lemon-zest']}
				>{edge.label}
				{stepNumber(steps, edge.from)} → {stepNumber(steps, edge.to)}</span
			>
		{/each}
	</div>
</div>

<style>
	.map {
		container-type: inline-size;
	}
	.viewport {
		max-height: max(150px, 94dvh - 12em);
	}
	[data-kind='ai'] {
		border-radius: 50%;
	}
	[data-kind='human'] {
		transform: rotate(45deg) scale(0.8);
	}
	[data-kind='human'] b {
		transform: rotate(-45deg) scale(1.25);
	}
	@container (width < 17em) {
		p {
			display: none;
		}
		.viewport {
			max-height: max(180px, 94dvh - 9em);
		}
	}
	@media (max-height: 380px) {
		.hint {
			display: none;
		}
	}
</style>
