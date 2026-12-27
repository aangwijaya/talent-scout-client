<script lang="ts">
	import ReplayEventsMap from './ReplayEventsMap.svelte';
	import { onMount, tick, untrack } from 'svelte';
	import type { NodeId } from '$lib/server/api/types';
	import Dialog from './Dialog.svelte';
	import { PLAIN_NAMES } from './graph-copy';
	import { stepNumber, type GraphLine, type GraphStep, type Moment } from './graph-replay';

	type Props = {
		/** Gets the focus back. */
		opener: HTMLElement;
		steps: GraphStep[];
		lines: GraphLine[];
		moments: Moment[];
		position: number;
		onpick: (position: number) => void;
		onclose: () => void;
	};

	let { opener, steps, lines, moments, position, onpick, onclose }: Props = $props();

	let dialog: Dialog;
	const current = $derived(moments[position - 1]?.step ?? steps[0]?.id);
	let only = $state<NodeId | undefined>(untrack(() => current));
	let history = $state(false);
	let log: HTMLOListElement;
	let listHeading: HTMLHeadingElement;
	let listHeader: HTMLDivElement;

	function showSteps() {
		only = current;
		history = false;
	}
	async function showHistory(focusList = false) {
		if (focusList) listHeading.focus({ preventScroll: true });
		history = true;
		await tick();
		if (focusList) listHeader.scrollIntoView({ block: 'start' });
	}
	async function goToCurrent() {
		await showHistory();
		const row = log.querySelector<HTMLButtonElement>('[aria-current]');
		(row ?? listHeading).focus({ preventScroll: true });
		(row ?? listHeader).scrollIntoView({ block: 'start' });
	}
	async function filter(id: NodeId) {
		only = id;
		await tick();
		const result = log.querySelector('button') ?? listHeader.querySelector('button');
		result?.focus({ preventScroll: true });
		listHeader.scrollIntoView({ block: 'start' });
	}
	const rows = $derived(
		moments
			.map((moment, i) => ({ moment, at: i + 1 }))
			.filter(({ moment }) => history || only === undefined || moment.step === only)
	);

	onMount(() => dialog.open(opener));

	function pick(at: number) {
		onpick(at);
		dialog.close();
	}
</script>

<Dialog
	bind:this={dialog}
	sheet
	title="All events"
	description="{steps.length} steps · {moments.length} events"
	{onclose}
>
	<div
		class="replay-toolbar flex items-center gap-3 px-4 text-[15px] font-semibold max-lg:bg-obsidian max-lg:text-paper lg:gap-5 lg:border-b lg:border-swiss-line lg:px-5 lg:py-1"
	>
		{#each ['Steps', 'History'] as view (view)}
			<button
				type="button"
				aria-pressed={history === (view === 'History')}
				onclick={() => (view === 'History' ? showHistory() : showSteps())}
				class="hidden min-h-12 cursor-pointer border-b-[3px] border-transparent px-1 aria-pressed:border-swiss-brand lg:block"
				>{view}</button
			>
		{/each}
		{#if !history}
			<p class="map-hint min-w-0 py-1 text-[14px] font-normal [overflow-wrap:anywhere] lg:hidden">
				Choose a step to see its events.
			</p>
		{/if}
		<button
			type="button"
			onclick={goToCurrent}
			class="ml-auto min-h-11 shrink-0 cursor-pointer underline underline-offset-2 max-lg:focus-visible:!outline-lemon-zest lg:text-swiss-brand"
			>Current event</button
		>
	</div>
	{#if !history}
		<div class="lg:hidden">
			<ReplayEventsMap {lines} {steps} {moments} {position} only={only ?? null} onfilter={filter} />
		</div>
		<ol
			data-step-grid
			class="mx-5 mt-4 hidden grid-cols-2 gap-px border border-swiss-line bg-swiss-line lg:grid"
		>
			{#each steps as { id, status } (id)}
				<li class="min-w-0">
					<button
						type="button"
						aria-pressed={only === id}
						aria-current={current === id ? 'step' : undefined}
						title="{PLAIN_NAMES[id]} · {status}"
						onclick={() => filter(id)}
						class={[
							'flex min-h-[50px] w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-[15px] font-semibold [overflow-wrap:anywhere] -outline-offset-2',
							current === id ? 'bg-lemon-zest' : 'bg-swiss-card hover:bg-swiss-wash',
							only === id && current !== id && 'underline decoration-swiss-brand underline-offset-4'
						]}
					>
						<span class={['font-bold tabular-nums', current !== id && 'text-swiss-brand']}>
							{stepNumber(steps, id)}
						</span>
						<span class="min-w-0">{PLAIN_NAMES[id]}<span class="sr-only"> {status}</span></span>
					</button>
				</li>
			{/each}
		</ol>
	{/if}
	<div>
		<div
			bind:this={listHeader}
			class="flex min-h-14 scroll-mt-[6em] flex-wrap items-center justify-between gap-x-3 px-5 py-1 [overflow-wrap:anywhere]"
		>
			<h3 bind:this={listHeading} tabindex="-1" class="text-[17px] font-bold">
				{#if !history && only}
					<span class="lg:hidden">{stepNumber(steps, only)} · {PLAIN_NAMES[only]}</span>
					<span class="hidden lg:inline"
						>{PLAIN_NAMES[only]} · {rows.length} {rows.length === 1 ? 'event' : 'events'}</span
					>
				{:else}
					Event history
				{/if}
			</h3>
			{#if !history && only}
				<button
					type="button"
					onclick={() => showHistory(true)}
					class="min-h-11 cursor-pointer text-[15px] font-semibold text-swiss-brand underline underline-offset-2"
				>
					<span class="lg:hidden">All {moments.length} events</span>
					<span class="hidden lg:inline">Show all</span>
				</button>
			{:else if history}
				<button
					type="button"
					onclick={async () => {
						listHeading.focus({ preventScroll: true });
						showSteps();
						await tick();
						const sheet = listHeader.closest('dialog');
						const step = sheet?.querySelector<HTMLButtonElement>('[data-steps] [aria-current]');
						(step ?? listHeading).focus({ preventScroll: true });
						sheet?.scrollTo({ top: 0 });
					}}
					class="min-h-11 cursor-pointer text-[15px] font-semibold text-swiss-brand underline underline-offset-2 lg:hidden"
					>Step map</button
				>
			{/if}
		</div>
		<ol bind:this={log} data-events class="border-t border-swiss-line">
			{#each rows as { moment, at } (at)}
				<li class="border-b border-swiss-line">
					<button
						type="button"
						aria-current={at === position ? 'step' : undefined}
						onclick={() => pick(at)}
						class={[
							'grid min-h-14 w-full cursor-pointer scroll-mt-[7em] gap-1 px-5 py-3 text-left [overflow-wrap:anywhere] -outline-offset-2',
							at === position ? 'bg-lemon-zest' : 'hover:bg-swiss-wash'
						]}
					>
						<span class="flex flex-wrap gap-x-4 text-[15px] font-bold tabular-nums">
							<span>Event {at}</span>
							<span>Step {stepNumber(steps, moment.step)}</span>
						</span>
						<span class="min-w-0">
							<span class="block text-[16px] leading-snug font-semibold">{moment.title}</span>
							{#if moment.detail}
								<span class="block text-[15px] leading-snug">{moment.detail}</span>
							{/if}
							{#if moment.raw}
								<span class="mt-0.5 block font-mono text-[13px]">{moment.raw}</span>
							{/if}
						</span>
						{#if moment.time}
							<span class="font-mono text-[13px] leading-6">{moment.time}</span>
						{/if}
					</button>
				</li>
			{/each}
			{#if rows.length === 0}
				<li class="px-5 py-4 text-[15px]">This step has no events yet.</li>
			{/if}
		</ol>
	</div>
</Dialog>

<style>
	.replay-toolbar {
		container-type: inline-size;
	}
	@container (width < 11em) {
		.map-hint {
			display: none;
		}
	}
	@media (max-height: 380px) {
		.map-hint {
			display: none;
		}
	}
</style>
