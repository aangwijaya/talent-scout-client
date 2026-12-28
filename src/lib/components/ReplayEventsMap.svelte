<script lang="ts">
	import { onMount } from 'svelte';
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

	const arrow = $props.id();
	const colors = {
		idle: 'swiss-line-strong',
		taken: 'swiss-line',
		latest: 'lemon-zest'
	} as const;
	const current = $derived(moments[position - 1]);
	const active = $derived(current?.edge && edgeId(current.edge.from, current.edge.to));
	const column = (i: number) => (i % 4 === 0 || i % 4 === 3 ? 0 : 1);
	const routes = $derived(
		momentEdges(moments).filter(({ from, to }) => {
			const a = steps.findIndex(({ id }) => id === from);
			const b = steps.findIndex(({ id }) => id === to);
			return a >= 0 && b >= 0 && b !== a + 1;
		})
	);

	let viewport: HTMLDivElement;
	let grid: HTMLOListElement;
	let paths = $state<Record<string, string>>({});

	onMount(() => {
		let centeredAt: number | undefined;
		// Measure the rendered stamps so text scaling, wrapping and the rotated diamond
		// are reflected in the arrow endpoints. Stream updates don't affect this geometry.
		const measure = () => {
			const origin = grid.getBoundingClientRect();
			if (!origin.width) return;
			const stamps = [...grid.querySelectorAll('[data-kind]')].map((el) =>
				el.getBoundingClientRect()
			);
			const next: Record<string, string> = {};
			for (let i = 0; i < stamps.length - 1; i++) {
				const a = stamps[i];
				const b = stamps[i + 1];
				const id = edgeId(steps[i].id, steps[i + 1].id);
				const rightward = column(i) === 0;
				const vertical = i % 2 === 1;
				const x1 = (vertical ? a.left + a.width / 2 : rightward ? a.right : a.left) - origin.left;
				const x2 = (vertical ? b.left + b.width / 2 : rightward ? b.left : b.right) - origin.left;
				const y1 = (vertical ? a.bottom : a.top + a.height / 2) - origin.top;
				const y2 = (vertical ? b.top : b.top + b.height / 2) - origin.top;
				next[id] = `M${x1} ${y1}L${x2} ${y2}`;
			}
			paths = next;

			// Once someone scrolls the map, leave that position in their control.
			if (centeredAt !== undefined && viewport.scrollTop !== centeredAt) return;
			const button = grid.querySelector<HTMLButtonElement>('[aria-current]');
			if (button) {
				viewport.scrollTop = button.offsetTop + (button.offsetHeight - viewport.clientHeight) / 2;
				centeredAt = viewport.scrollTop;
			}
		};
		const observer = new ResizeObserver(measure);
		observer.observe(grid);
		observer.observe(viewport);
		for (const stamp of grid.querySelectorAll('[data-kind]')) observer.observe(stamp);
		return () => observer.disconnect();
	});
</script>

<div class="bg-obsidian px-3 py-2 [overflow-wrap:anywhere] text-paper">
	<div bind:this={viewport} class="viewport overflow-y-auto">
		<div class="relative">
			<svg aria-hidden="true" class="pointer-events-none absolute inset-0 size-full">
				<defs>
					{#each Object.entries(colors) as [state, color] (state)}
						<marker
							id="{arrow}-{state}"
							viewBox="0 0 6 6"
							refX="6"
							refY="3"
							markerWidth="6"
							markerHeight="6"
							markerUnits="userSpaceOnUse"
							orient="auto"
						>
							<path d="M0 0L6 3L0 6Z" fill="var(--color-{color})" />
						</marker>
					{/each}
				</defs>
				{#each lines as { id, state } (id)}
					{#if paths[id]}
						{@const paint = active === id ? 'latest' : state === 'idle' ? 'idle' : 'taken'}
						<path
							d={paths[id]}
							marker-end="url(#{arrow}-{paint})"
							fill="none"
							stroke="var(--color-{colors[paint]})"
							data-edge={id}
							data-state={state}
							data-active-edge={active === id ? id : undefined}
							stroke-width={active === id ? 3 : 2}
						/>
					{/if}
				{/each}
			</svg>
			<ol bind:this={grid} data-steps class="relative grid grid-cols-2 gap-x-5 gap-y-2 py-1">
				{#each steps as { id, status, visual }, i (id)}
					<li
						style:grid-column={column(i) + 1}
						style:grid-row={Math.floor(i / 2) + 1}
						class="grid min-w-0"
					>
						<button
							type="button"
							aria-pressed={only === id}
							aria-current={id === current?.step ? 'step' : undefined}
							title="{PLAIN_NAMES[id]} · {status}"
							onclick={() => onfilter(id)}
							class={[
								'flex min-h-[44px] cursor-pointer items-center gap-2 py-1 text-[14px] leading-tight font-semibold -outline-offset-2 focus-visible:!outline-lemon-zest',
								column(i) === 0 ? 'flex-row-reverse text-right' : 'text-left'
							]}
						>
							<span
								data-kind={NODE_KIND[id]}
								class={[
									'relative isolate grid shrink-0 place-items-center text-[15px] font-bold tabular-nums',
									NODE_KIND[id] === 'human' ? 'size-[min(2.3em,60px)]' : 'size-[min(2.3em,50px)]',
									only === id && id !== current?.step && 'outline-2 outline-offset-1 outline-paper',
									(id === current?.step || visual !== 'idle') && 'text-obsidian'
								]}
							>
								<span
									aria-hidden="true"
									class={[
										'absolute inset-0 -z-10 border-2',
										NODE_KIND[id] === 'ai' && 'rounded-full',
										NODE_KIND[id] === 'human' && 'scale-[0.7071] rotate-45',
										id === current?.step
											? 'border-lemon-zest bg-lemon-zest'
											: visual === 'idle'
												? 'border-paper bg-obsidian'
												: 'border-paper bg-paper'
									]}
								></span>
								<b>{stepNumber(steps, id)}</b>
							</span>
							<span
								class={[
									'min-w-0 flex-1',
									id === current?.step && 'text-lemon-zest underline underline-offset-2'
								]}>{PLAIN_NAMES[id]}<span class="sr-only"> {status}</span></span
							>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	</div>
	{#if routes.length}
		<div class="flex flex-wrap justify-between gap-x-3 border-t border-paper/45 pt-2 text-[14px]">
			{#each routes as { id, labels, from, to } (id)}
				{@const label = edgeLabelWords(labels.join(' · '))}
				<span
					data-active-edge={active === id ? id : undefined}
					class={[active === id && 'font-bold text-lemon-zest', 'motion-safe:transition-colors']}
					>{label ? label.charAt(0).toUpperCase() + label.slice(1) + ' ' : ''}{stepNumber(
						steps,
						from
					)} → {stepNumber(steps, to)}</span
				>
			{/each}
		</div>
	{/if}
</div>

<style>
	.viewport {
		max-height: max(150px, 94dvh - 14em);
	}
</style>
