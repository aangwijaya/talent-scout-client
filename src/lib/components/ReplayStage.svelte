<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { onMount, type Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { NodeId } from '$lib/server/api/types';
	import GraphView from './GraphView.svelte';
	import ReplayEvents from './ReplayEvents.svelte';
	import { NODE_KIND, PLAIN_NAMES, TAG_LABELS } from './graph-copy';
	import {
		neighbours,
		stepNumber,
		swipeStep,
		type GraphLine,
		type GraphStep,
		type Moment
	} from './graph-replay';

	type Props = {
		title: string;
		/** Phones: a second line under the title. */
		subtitle?: string;
		playLabel?: string;
		steps: GraphStep[];
		lines: GraphLine[];
		/** Every event, also those after `position`. */
		moments: Moment[];
		/** How many events are shown; 1 is the first. */
		position: number;
		current: NodeId | null;
		selected: NodeId | null;
		playing: boolean;
		ended?: boolean;
		failed?: boolean;
		/** A live run has no controls: this text takes their place. */
		live?: string | null;
		onselect: (id: NodeId | null) => void;
		onseek: (position: number) => void;
		ontoggle: () => void;
		/** What the sheet says about a step, under its name. */
		sheet: Snippet<[NodeId]>;
	};

	let {
		title,
		subtitle,
		playLabel = 'Play',
		steps,
		lines,
		moments,
		position,
		current,
		selected,
		playing,
		ended = true,
		failed = false,
		live = null,
		onselect,
		onseek,
		ontoggle,
		sheet
	}: Props = $props();

	// The server renders both layouts and CSS shows one; after that only the matching one stays.
	const small = new MediaQuery('max-width: 1023.98px', false);
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	const total = $derived(moments.length);
	const shown = $derived(selected ?? current ?? steps[0].id);
	const step = $derived(steps.find(({ id }) => id === shown) ?? steps[0]);
	const finished = $derived(ended && total > 0 && position === total);
	const word = $derived.by(() => {
		if (live !== null) return 'Live';
		if (playing) return 'Playing';
		if (!finished) return 'Paused';
		return failed ? 'Failed' : 'Finished';
	});
	const around = $derived(neighbours(moments, position, shown));

	let listOpener = $state<HTMLElement | null>(null);

	let touch: { x: number; y: number } | null = null;
	function ontouchstart({ touches }: TouchEvent) {
		touch = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
	}
	function ontouchend({ changedTouches: [end] }: TouchEvent) {
		if (!touch || live !== null) return;
		const by = swipeStep(end.clientX - touch.x, end.clientY - touch.y);
		touch = null;
		if (by && position + by >= 1 && position + by <= total) onseek(position + by);
	}

	const base =
		'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 border border-paper/50 px-3 text-[15px] font-semibold text-paper disabled:cursor-not-allowed disabled:border-paper/25 disabled:text-paper/50 max-lg:min-h-[49px] max-lg:px-1 max-lg:flex-wrap max-lg:gap-1';
	// Not for Play: this dark hover would hide its dark text.
	const control = `${base} enabled:hover:bg-paper/10`;
</script>

{#snippet restart()}
	<button
		type="button"
		disabled={position <= 1}
		onclick={() => onseek(1)}
		class={[control, 'max-lg:flex-col max-lg:gap-0.5 max-lg:text-[13px]']}
	>
		<RotateCcw size={16} aria-hidden="true" /> Restart
	</button>
{/snippet}
{#snippet previous()}
	<button
		type="button"
		aria-label="Previous event"
		disabled={position <= 1}
		onclick={() => onseek(position - 1)}
		class={control}
	>
		<ChevronLeft size={20} aria-hidden="true" />
	</button>
{/snippet}
{#snippet play()}
	<button
		type="button"
		disabled={total === 0}
		onclick={ontoggle}
		class={[
			base,
			'border-lemon-zest bg-lemon-zest !text-obsidian enabled:hover:bg-paper lg:min-w-28'
		]}
	>
		{#if playing}
			<Pause size={18} aria-hidden="true" /> Pause
		{:else}
			<Play size={18} aria-hidden="true" /> {finished ? 'Replay' : playLabel}
		{/if}
	</button>
{/snippet}
{#snippet next()}
	<button
		type="button"
		aria-label="Next event"
		disabled={position >= total}
		onclick={() => onseek(position + 1)}
		class={control}
	>
		<ChevronRight size={20} aria-hidden="true" />
	</button>
{/snippet}
{#snippet count()}
	<span class="text-[15px] font-medium whitespace-nowrap tabular-nums">
		Event {position} / {total}
	</span>
{/snippet}
{#snippet bar()}
	<!-- The native range is invisible on top of the bar: it carries the keyboard, touch and name. -->
	<div class="bar relative flex h-11 min-w-0 flex-1 items-center gap-1 max-lg:h-8">
		{#if total <= 20}
			{#each moments.keys() as i (i)}
				<span
					class={[
						'flex-1',
						i === position - 1
							? 'h-[11px] bg-lemon-zest max-lg:h-1.5'
							: i < position
								? 'h-[5px] bg-paper'
								: 'h-[5px] bg-paper/35'
					]}
				></span>
			{/each}
		{:else}
			<span class="absolute inset-x-0 h-[5px] bg-paper/35"></span>
			<span
				class="absolute left-0 h-[5px] bg-paper"
				style:width="{((position - 1) / (total - 1)) * 100}%"
			></span>
			<span
				class="absolute h-[19px] w-[11px] -translate-x-1/2 bg-lemon-zest"
				style:left="{((position - 1) / (total - 1)) * 100}%"
			></span>
		{/if}
		<input
			type="range"
			aria-label="Replay position"
			aria-valuetext="Event {position} of {total}, {PLAIN_NAMES[
				moments[position - 1]?.step ?? 'planner'
			]}"
			min="1"
			max={Math.max(total, 1)}
			value={position}
			disabled={total === 0}
			oninput={(event) => onseek(Number(event.currentTarget.value))}
			class="absolute inset-x-0 -inset-y-1.5 m-0 cursor-pointer opacity-0 lg:inset-y-0"
		/>
	</div>
{/snippet}
{#snippet allEvents()}
	<button
		type="button"
		aria-haspopup="dialog"
		disabled={total === 0}
		onclick={(event) => (listOpener = event.currentTarget)}
		class={[control, 'shrink-0 max-lg:max-w-[45%]']}
	>
		All events
	</button>
{/snippet}
{#snippet follow()}
	<span class="text-[14px] font-medium text-swiss-muted">
		{selected ? 'Selected step' : 'Step'}
		{stepNumber(steps, shown)}
	</span>
	{#if selected}
		<button
			type="button"
			onclick={() => onselect(null)}
			class="inline-flex min-h-11 cursor-pointer items-center text-[15px] font-semibold text-swiss-brand underline underline-offset-2 hover:no-underline"
			>Follow the active step</button
		>
	{/if}
{/snippet}

{#if !mounted || !small.current}
	<div data-stage="desktop" class="stage bg-obsidian px-8 pb-6 text-paper max-lg:hidden">
		<div
			class="flex min-h-[58px] flex-wrap items-center justify-between gap-x-6 border-b border-paper/50"
		>
			<p class="text-[15px] font-bold">
				{title} · <span class="text-lemon-zest">{word}</span>
			</p>
			<ul class="flex gap-4 text-[15px]" aria-label="Key">
				{#each ['ai', 'code', 'human'] as const as kind (kind)}
					<li class="flex items-center gap-2">
						<svg
							viewBox="0 0 20 20"
							width="18"
							height="18"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							aria-hidden="true"
						>
							{#if kind === 'ai'}<circle cx="10" cy="10" r="7" />
							{:else if kind === 'code'}<rect x="3" y="3" width="14" height="14" />
							{:else}<path d="M10 1L19 10L10 19L1 10Z" />{/if}
						</svg>
						{TAG_LABELS[kind]}
					</li>
				{/each}
			</ul>
		</div>
		<div class="flex items-center gap-[9px] pt-2.5">
			{#if live === null}
				{@render restart()}
				{@render previous()}
				{@render play()}
				{@render next()}
				<span class="mx-3">{@render count()}</span>
				{@render bar()}
				<span class="ml-3">{@render allEvents()}</span>
			{:else}
				<p class="mr-auto text-[15px]">{live}</p>
				{@render allEvents()}
			{/if}
		</div>
		<div class="plot">
			<div class="col-start-1 row-start-1">
				<GraphView {steps} {lines} {current} {selected} {onselect} />
			</div>
			<section aria-label="Step detail" class="sheet">
				<span aria-hidden="true" class="sheet-number">{stepNumber(steps, shown)}</span>
				<div class="min-w-0 flex-1">
					<div class="flex flex-wrap items-center justify-between gap-x-4">{@render follow()}</div>
					<p class="text-[16px] font-bold">{PLAIN_NAMES[shown]} · {step.status}</p>
					{@render sheet(shown)}
				</div>
			</section>
		</div>
	</div>
{/if}

{#if !mounted || small.current}
	<div
		data-stage="phone"
		class="stage bg-obsidian px-5 pt-3 [overflow-wrap:anywhere] text-paper lg:hidden"
	>
		<div class="flex items-center justify-between gap-3 border-b border-paper/50 pb-3">
			<div class="min-w-0">
				<p class="text-[18px] leading-tight font-bold">{title}</p>
				{#if subtitle}<p class="mt-1 text-[14px] font-medium">{subtitle}</p>{/if}
			</div>
			{@render allEvents()}
		</div>
		<div class="flex flex-wrap items-center justify-between gap-x-3 pt-2">
			<span class="text-[15px] font-bold text-lemon-zest">{word}</span>
			{#if live === null}{@render count()}{:else}<span class="text-[15px]">{live}</span>{/if}
		</div>
		{#if live === null}
			<div class="flex">{@render bar()}</div>
			<p class="text-[14px]">Swipe the paper or use the arrows below.</p>
		{/if}

		<!-- Swiping repeats the Previous and Next buttons, so it needs no role of its own. -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="touch-pan-y touch-pinch-zoom pt-3 pb-6" {ontouchstart} {ontouchend}>
			<div data-film class="relative grid grid-cols-3">
				{#each [around[0], null, around[1]] as moment, i (i)}
					{@const id = i === 1 ? shown : moment?.step}
					{@const info = steps.find((other) => other.id === id)}
					<div
						class={[
							'relative flex min-w-0 flex-col items-center text-center text-[14px] leading-tight',
							i === 1 && 'text-lemon-zest'
						]}
					>
						{#if i < 2}<span
								aria-hidden="true"
								class="absolute top-4 left-1/2 h-0.5 w-full bg-paper"
							></span>{/if}
						{#if info}
							{@const shape = NODE_KIND[info.id]}
							<span class="relative grid size-[max(36px,1.7em)] place-items-center">
								<span
									class={[
										'absolute border-2',
										shape === 'human' ? 'inset-1.5 rotate-45' : 'inset-0',
										shape === 'ai' && 'rounded-full',
										i === 0 && 'border-paper bg-paper',
										i === 1 && 'border-lemon-zest bg-lemon-zest',
										i === 2 && 'border-paper bg-obsidian'
									]}
								></span>
								<span class={['relative text-[15px] font-bold', i < 2 && 'text-obsidian']}
									>{stepNumber(steps, info.id)}</span
								>
							</span>
							<span class="mt-2 min-h-[2.5em] px-0.5 font-semibold">{PLAIN_NAMES[info.id]}</span>
							<span class="mt-1 px-0.5">{moment?.state ?? info.status}</span>
						{:else}
							<span class="relative mt-2.5 bg-obsidian px-2">{i === 0 ? 'Start' : 'End'}</span>
						{/if}
					</div>
				{/each}
			</div>

			<div class="papers">
				<section data-card aria-label="Step detail" class="card">
					<div
						class="flex flex-wrap items-center justify-between gap-x-2 border-b border-dashed border-swiss-line-strong pb-2 text-[15px] font-bold"
					>
						{@render follow()}
						<span>{TAG_LABELS[NODE_KIND[shown]]}</span>
						<span>{step.status}</span>
					</div>
					<p class="mt-3 text-[23px] leading-tight font-extrabold tracking-[-0.03em]">
						{PLAIN_NAMES[shown]}
					</p>
					{@render sheet(shown)}
				</section>
			</div>
		</div>

		{#if live === null}
			<div
				class="flex flex-wrap gap-[7px] pb-[calc(12px+env(safe-area-inset-bottom))] [&>button]:max-w-full [&>button]:grow"
			>
				{@render restart()}
				{@render play()}
				{@render previous()}
				{@render next()}
			</div>
		{/if}
	</div>
{/if}

{#if listOpener}
	<ReplayEvents
		opener={listOpener}
		{lines}
		{steps}
		{moments}
		{position}
		onpick={onseek}
		onclose={() => (listOpener = null)}
	/>
{/if}

<style>
	/* On ink the violet outline would not show; on the white sheet the lemon one would not. */
	.stage :global(:focus-visible),
	.bar:has(:focus-visible) {
		outline: 2px solid var(--color-lemon-zest);
		outline-offset: 2px;
		box-shadow: none;
	}
	.stage .sheet :global(:focus-visible),
	.stage .card :global(:focus-visible) {
		outline-color: var(--color-swiss-focus);
	}
	/* The drawing and the sheet share one grid cell: the sheet starts below the lines on its side
	   and a long one makes the plot taller, so it never covers the graph. */
	.plot {
		--u: calc(100cqw / 1240);
		display: grid;
		width: 100%;
		max-width: clamp(850px, calc((100dvh - var(--stage-offset, 284px)) * 1.71), 1350px);
		margin-inline: auto;
		container-type: inline-size;
	}
	.sheet {
		grid-area: 1 / 1;
		align-self: end;
		justify-self: end;
		display: flex;
		align-items: center;
		gap: 18px;
		width: 47%;
		min-height: calc(218 * var(--u));
		margin: calc(464 * var(--u)) 4.2% 14px 0;
		padding: 16px 22px;
		background: var(--color-paper);
		color: var(--color-obsidian);
		box-shadow:
			3px 4px 1px var(--color-blush),
			6px 9px 14px color-mix(in srgb, var(--color-obsidian) 27%, transparent);
	}
	.sheet-number {
		flex: none;
		color: var(--color-royal-violet);
		font-size: clamp(38px, 3.8vw, 56px);
		font-weight: 750;
		line-height: 1;
		letter-spacing: -0.06em;
	}
	/* Two coloured sheets lie under the white one. */
	.papers {
		position: relative;
		isolation: isolate;
		margin: 20px 8px 0;
	}
	.card {
		min-height: 200px;
		padding: 12px 16px 16px;
		background: var(--color-paper);
		color: var(--color-obsidian);
	}
	.papers::before,
	.papers::after {
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--color-orchid);
		content: '';
		transform: translateY(6px) rotate(-2deg);
	}
	.papers::after {
		background: var(--color-blush);
		transform: rotate(1.8deg);
	}
</style>
