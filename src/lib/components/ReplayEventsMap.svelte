<script lang="ts">
	import type { NodeId } from '$lib/server/api/types';
	import { edgeId } from '$lib/stores/graph';
	import { PLAIN_NAMES, edgeLabelWords } from './graph-copy';
	import { momentEdges, stepNumber, type GraphStep, type Moment } from './graph-replay';

	let {
		steps,
		moments,
		position,
		only,
		onfilter
	}: {
		steps: GraphStep[];
		moments: Moment[];
		position: number;
		only: NodeId | null;
		onfilter: (id: NodeId) => void;
	} = $props();

	const current = $derived(moments[position - 1]);
	const active = $derived(current?.edge && edgeId(current.edge.from, current.edge.to));
	// Two rows read in opposite directions so the fifth and sixth steps are neighbours.
	const column = (i: number) => (i < 5 ? i : 9 - i);
	const x = (i: number) => column(i) * 100 + 50;
	const y = (i: number) => (i < 5 ? 48 : 112);
	function path(a: number, b: number) {
		if (a === b) return `M${x(a)} ${y(a)} c-60 -52 60 -52 0 0`;
		if (a > b && y(a) === y(b)) return `M${x(a)} ${y(a)} V${a < 5 ? 10 : 150} H${x(b)} V${y(b)}`;
		return `M${x(a)} ${y(a)} L${x(b)} ${y(b)}`;
	}
	const edges = $derived.by(() => {
		const ids = steps.map((s) => s.id);
		return momentEdges(moments).flatMap(({ id, from, to, labels }) => {
			const a = ids.indexOf(from);
			const b = ids.indexOf(to);
			if (a < 0 || b < 0) return [];
			return [
				{ id, from, to, label: edgeLabelWords(labels.join(' · ')), d: path(a, b), back: b <= a }
			];
		});
	});
</script>

<div class="map bg-obsidian px-4 py-3 text-paper">
	{#if current}
		<p class="text-[15px] font-bold text-lemon-zest">
			Step {stepNumber(steps, current.step)} · {PLAIN_NAMES[current.step]}
		</p>
	{/if}
	<p class="hint text-[14px]">Choose a step to filter history.</p>
	<div class="relative">
		<svg
			aria-hidden="true"
			class="absolute inset-0 size-full"
			viewBox="0 0 500 160"
			preserveAspectRatio="none"
		>
			{#each edges as edge (edge.id)}
				<path
					d={edge.d}
					stroke-dasharray={edge.back ? '5 3' : undefined}
					fill="none"
					vector-effect="non-scaling-stroke"
					data-active-edge={active === edge.id ? edge.id : undefined}
					class={[
						active === edge.id ? 'stroke-lemon-zest stroke-[3]' : 'stroke-swiss-line stroke-2',
						'motion-safe:transition-colors'
					]}
				/>
			{/each}
		</svg>
		<ol data-steps class="nodes relative grid grid-cols-5 grid-rows-[64px_64px] py-[16px]">
			{#each steps as { id, status, visual }, i (id)}
				<li
					style:grid-column={column(i) + 1}
					style:grid-row={i < 5 ? 1 : 2}
					class="grid place-items-center"
				>
					<button
						type="button"
						aria-pressed={only === id}
						aria-current={id === current?.step ? 'step' : undefined}
						title="{PLAIN_NAMES[id]} · {status}"
						onclick={() => onfilter(id)}
						class="grid size-[44px] cursor-pointer place-items-center focus-visible:!outline-lemon-zest"
					>
						<span
							aria-hidden="true"
							class={[
								'grid size-[36px] place-items-center border-2 text-[15px] font-bold tabular-nums',
								only === id && 'outline-2 outline-offset-2 outline-paper',
								id === current?.step
									? 'border-lemon-zest bg-lemon-zest text-obsidian'
									: visual === 'idle'
										? 'border-paper bg-obsidian'
										: 'border-paper bg-paper text-obsidian'
							]}>{stepNumber(steps, id)}</span
						>
						<span class="sr-only">{PLAIN_NAMES[id]} {status}</span>
					</button>
				</li>
			{/each}
		</ol>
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

<ol class="hidden lg:block">
	{#each steps as { id, status } (id)}
		<li>
			<button
				type="button"
				onclick={() => onfilter(id)}
				class="flex min-h-12 w-full cursor-pointer items-center gap-3 border-b border-swiss-line px-5 text-[15px] -outline-offset-2 hover:bg-swiss-wash"
			>
				<span class="font-bold tabular-nums">{stepNumber(steps, id)}</span>
				<span class="flex-1 text-left font-semibold">{PLAIN_NAMES[id]}</span>
				<span>{status}</span>
			</button>
		</li>
	{/each}
</ol>

<style>
	@media (max-height: 380px) {
		.map {
			padding-block: 4px;
		}
		.hint {
			display: none;
		}
		.nodes {
			grid-template-rows: 48px 48px;
			padding-block: 12px;
		}
	}
</style>
