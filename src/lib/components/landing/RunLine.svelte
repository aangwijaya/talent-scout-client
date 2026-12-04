<script module lang="ts">
	const control =
		'inline-flex h-10 cursor-pointer items-center justify-center rounded-full text-body-sm font-semibold outline-hidden active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-card focus-visible:ring-offset-2 focus-visible:ring-offset-ink touch:h-11';
</script>

<script lang="ts">
	import {
		KIND_TEXT,
		RETRY_EVENT,
		RUN_EVENTS,
		STATE_TEXT,
		STATIONS,
		linePath,
		statesAt,
		type Station,
		type StationState
	} from './run-line';

	const LAST = RUN_EVENTS.length;
	const id = $props.id();

	// The page loads at the end of the run, so the server HTML shows the final state.
	let n = $state(LAST);
	let playing = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const states = $derived(statesAt(n));
	const event = $derived(n > 0 ? RUN_EVENTS[n - 1] : undefined);
	const label = $derived(playing ? 'Pause' : n === LAST ? 'Replay' : 'Resume');

	const interval = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1800 : 1150);

	function stop() {
		clearTimeout(timer);
		playing = false;
	}
	function next() {
		timer = setTimeout(() => {
			n += 1;
			if (n < LAST) next();
			else playing = false;
		}, interval());
	}
	function toggle() {
		if (playing) return stop();
		if (n === LAST) n = 1;
		playing = true;
		next();
	}
	function step() {
		stop();
		n = n === LAST ? 1 : n + 1;
	}

	$effect(() => () => clearTimeout(timer));

	type Layout = 'desktop' | 'phone';
	const SIZES: Record<Layout, Record<'normal' | 'small' | 'big', number>> = {
		desktop: { normal: 30, small: 22, big: 48 },
		phone: { normal: 28, small: 22, big: 42 }
	};
	const radius = (s: Station, layout: Layout) =>
		SIZES[layout][s.kind === 'you' ? 'big' : s.kind === 'advisory' ? 'small' : 'normal'] / 2;

	const FILL: Record<Exclude<StationState, 'idle'>, string> = {
		running: 'fill-brand-strong stroke-brand-strong',
		passed: 'fill-success stroke-success',
		retry: 'fill-warning stroke-warning',
		failed: 'fill-danger stroke-danger',
		waiting: 'fill-ink stroke-ink'
	};
	const RING = {
		ai: 'stroke-ai',
		advisory: 'stroke-ai',
		code: 'stroke-line-strong',
		you: 'stroke-ink'
	};
	const MONO = {
		ai: 'fill-ai-text text-[12px] font-extrabold',
		advisory: 'fill-ai-text text-[12px] font-extrabold',
		code: 'fill-muted font-mono text-[10px]',
		you: 'fill-ink text-[12px] font-extrabold'
	};
	const STATUS: Record<StationState, string> = {
		idle: 'fill-helper',
		running: 'fill-brand-strong',
		passed: 'fill-success-text',
		retry: 'fill-warning-text',
		failed: 'fill-danger-text',
		waiting: 'fill-brand-strong'
	};
	const HALO: Partial<Record<StationState, [number, string]>> = {
		running: [7, 'fill-brand-strong opacity-20'],
		waiting: [10, 'fill-ink opacity-12']
	};

	const pickRan = $derived(states.pick !== 'idle');
	const retried = $derived(n >= RETRY_EVENT);

	const CAST = [
		{
			mark: 'P',
			ring: 'size-[22px] border-[3px] border-ai text-ai-text',
			bold: '4 AI agents',
			text: 'Planner, Interviewer, Judge, Scorer'
		},
		{
			mark: 'A',
			ring: 'size-[18px] border-2 border-ai text-ai-text',
			bold: '2 advisory AI',
			text: 'never scored'
		},
		{
			mark: '{ }',
			ring: 'size-[22px] border-2 border-dashed border-line-strong font-mono text-muted',
			bold: '3 code checks',
			text: ''
		},
		{
			mark: 'You',
			ring: 'size-[22px] bg-ink text-[8px] text-card',
			bold: '1 person',
			text: 'decides'
		}
	];
</script>

{#snippet station(s: Station, index: number, layout: Layout)}
	{@const state = states[s.id]}
	{@const r = radius(s, layout)}
	{@const at = s[layout]}
	{@const halo = HALO[state]}
	<g data-station={s.id} data-state={state} transform="translate({at.x} {at.y})">
		<g
			class={[
				'motion-safe:transition-transform motion-safe:duration-300',
				(state === 'running' || state === 'retry') && 'scale-115'
			]}
		>
			{#if halo}<circle r={r + halo[0]} class={halo[1]} />{/if}
			<circle
				{r}
				stroke-width="3"
				stroke-dasharray={state === 'idle' && s.kind === 'code' ? '4 3' : undefined}
				class={state === 'idle' ? `fill-card ${RING[s.kind]}` : FILL[state]}
			/>
			<text
				text-anchor="middle"
				dominant-baseline="central"
				class={[MONO[s.kind], state !== 'idle' && 'fill-card!']}>{s.mono}</text
			>
		</g>
		{#if layout === 'phone'}
			<text x={r + 12} y="5" class="text-body-sm">
				<tspan class={['fill-ink', s.kind === 'you' ? 'font-extrabold' : 'font-bold']}
					>{s.name}</tspan
				>
				<tspan dx="8" class={['text-caption font-semibold', STATUS[state]]}
					>{STATE_TEXT[state]}</tspan
				>
			</text>
		{:else}
			{@const anchor = index === 0 ? 'start' : index === STATIONS.length - 1 ? 'end' : 'middle'}
			{@const x = anchor === 'start' ? -r : anchor === 'end' ? r : 0}
			{@const y = s.desktop.label === 'below' ? r + 22 : -r - 26}
			<text {x} {y} text-anchor={anchor}>
				<tspan
					class={s.kind === 'you'
						? 'fill-ink text-[17px] font-extrabold'
						: 'fill-ink text-body-sm font-bold'}>{s.name}</tspan
				>
				<tspan {x} dy="17" class={['text-caption font-semibold', STATUS[state]]}
					>{STATE_TEXT[state]}</tspan
				>
			</text>
		{/if}
	</g>
{/snippet}

{#snippet line(layout: Layout)}
	{@const axis = layout === 'desktop' ? 'x' : 'y'}
	{#each STATIONS.slice(1) as to, i (to.id)}
		{@const d = linePath(STATIONS[i][layout], to[layout], axis)}
		<path {d} class="fill-none stroke-line" stroke-width="4" />
		<path
			{d}
			pathLength="1"
			stroke-dasharray="1"
			stroke-dashoffset={states[to.id] === 'idle' ? 1 : 0}
			class="fill-none stroke-brand-strong motion-safe:transition-[stroke-dashoffset] motion-safe:duration-600"
			stroke-width="4"
		/>
	{/each}
{/snippet}

{#snippet arrow()}
	<defs>
		<marker
			id="{id}-arrow"
			viewBox="0 0 10 10"
			refX="8"
			refY="5"
			markerWidth="6"
			markerHeight="6"
			orient="auto-start-reverse"
		>
			<path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
		</marker>
	</defs>
{/snippet}

{#snippet arc(
	d: string,
	active: boolean,
	tone: 'brand' | 'warning',
	text: string,
	tx: number,
	ty: number,
	rotate = 0
)}
	<path
		{d}
		marker-end="url(#{id}-arrow)"
		stroke-dasharray="5 4"
		stroke-width={tone === 'warning' && active ? 2.5 : 2}
		class={[
			'fill-none',
			!active ? 'stroke-line-strong' : tone === 'brand' ? 'stroke-brand-strong' : 'stroke-warning'
		]}
	/>
	<text
		x={tx}
		y={ty}
		text-anchor="middle"
		transform={rotate ? `rotate(${rotate} ${tx} ${ty})` : undefined}
		class={[
			'text-caption font-semibold',
			!active ? 'fill-helper' : tone === 'brand' ? 'fill-brand-strong' : 'fill-warning-text'
		]}>{text}</text
	>
{/snippet}

<div class="flex flex-col">
	<ol class="sr-only">
		{#each STATIONS as s (s.id)}
			<li>{s.name}, {KIND_TEXT[s.kind]}</li>
		{/each}
	</ol>

	<div
		data-run-panel
		class="order-2 rounded-l-[32px] bg-card py-8 pl-5 shadow-[0_16px_56px_color-mix(in_srgb,var(--color-ink)_8%,transparent)] min-[1361px]:rounded-r-[32px] lg:pt-[52px] lg:pb-[76px] lg:pl-12"
	>
		<div aria-hidden="true" class="flex flex-col gap-8 pr-4 lg:gap-10 lg:pr-10">
			<ul class="order-2 flex flex-wrap gap-x-8 gap-y-3 lg:order-1">
				{#each CAST as c (c.bold)}
					<li class="flex items-center gap-2 text-body-sm text-body">
						<span
							class="flex shrink-0 items-center justify-center rounded-full text-[10px] leading-none font-extrabold {c.ring}"
							>{c.mark}</span
						>
						<span><strong class="font-extrabold text-ink">{c.bold}</strong> {c.text}</span>
					</li>
				{/each}
			</ul>
			<svg
				data-line="desktop"
				viewBox="0 0 1090 230"
				class="order-2 hidden w-full max-w-[1090px] overflow-visible lg:block"
			>
				{@render arrow()}
				{@render line('desktop')}
				{@render arc(
					'M490 66 C470 6 290 6 268 58',
					pickRan,
					'brand',
					'next question, 6 times',
					379,
					14
				)}
				{@render arc('M742 186 C734 230 638 230 626 158', retried, 'warning', 'retry', 684, 236)}
				{#each STATIONS as s, i (s.id)}{@render station(s, i, 'desktop')}{/each}
			</svg>
			<svg
				data-line="phone"
				viewBox="0 0 358 560"
				class="order-1 w-full max-w-[358px] overflow-visible lg:hidden"
			>
				{@render arrow()}
				{@render line('phone')}
				{@render arc(
					'M46 236 C8 228 6 140 30 128',
					pickRan,
					'brand',
					'next question',
					10,
					182,
					-90
				)}
				{@render arc('M40 358 C12 350 12 302 32 296', retried, 'warning', 'retry', 10, 328, -90)}
				{#each STATIONS as s, i (s.id)}{@render station(s, i, 'phone')}{/each}
			</svg>
		</div>
	</div>

	<div
		data-run-ticker
		class="relative z-10 order-1 mb-4 grid grid-cols-[minmax(0,1fr)] gap-3 rounded-[18px] bg-ink p-4 lg:order-3 lg:-mt-[34px] lg:mb-0 lg:flex lg:w-[720px] lg:max-w-full lg:items-center lg:gap-4 lg:self-end lg:rounded-full lg:py-3.5 lg:pr-10 lg:pl-3.5 lg:max-[1361px]:rounded-r-none"
	>
		<div class="min-w-0 lg:order-2 lg:flex-1">
			<p aria-live="polite" class="truncate text-base font-semibold text-card">
				{event?.sentence}
			</p>
			<p class="truncate font-mono text-caption text-wash">{event?.name}</p>
		</div>
		<div class="flex items-center gap-3 lg:contents">
			<button
				type="button"
				onclick={toggle}
				class="{control} min-w-24 bg-card px-5 text-ink lg:order-1">{label}</button
			>
			<button
				type="button"
				onclick={step}
				class="{control} border-[1.5px] border-wash/50 px-4 text-card max-lg:hidden lg:order-3"
				>Step</button
			>
			<span
				class="relative h-[3px] flex-1 overflow-hidden rounded-full bg-card/20 lg:absolute lg:inset-x-10 lg:bottom-2"
			>
				<span
					class="absolute inset-0 origin-left bg-card motion-safe:transition-transform motion-safe:duration-300"
					style:transform="scaleX({n / LAST})"
				></span>
			</span>
			<span data-count class="font-mono text-body-sm text-wash lg:order-4">{n}/{LAST}</span>
		</div>
	</div>
</div>
