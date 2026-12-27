<script lang="ts">
	import ReplayEventsMap from './ReplayEventsMap.svelte';
	import { onMount, tick } from 'svelte';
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
	let only = $state<NodeId | null>(null);
	let history = $state(false);
	let showAll = $state<HTMLButtonElement>();
	let log: HTMLOListElement;
	let historyHeading: HTMLDivElement;

	async function goToCurrent() {
		only = null;
		history = true;
		await tick();
		const row = log.querySelector<HTMLButtonElement>('[aria-current]');
		row?.focus({ preventScroll: true });
		row?.scrollIntoView({ block: 'start' });
	}
	async function filter(id: NodeId) {
		only = only === id ? null : id;
		history = true;
		await tick();
		if (!only) return;
		const result = log.querySelector('button') ?? showAll;
		result?.focus({ preventScroll: true });
		historyHeading.scrollIntoView({ block: 'start' });
	}
	const rows = $derived(
		moments
			.map((moment, i) => ({ moment, at: i + 1 }))
			.filter(({ moment }) => only === null || moment.step === only)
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
	<div class="flex items-center gap-3 px-4 py-1 text-[15px] font-semibold">
		{#each ['Steps', 'History'] as view (view)}
			<button
				type="button"
				aria-pressed={history === (view === 'History')}
				onclick={() => {
					history = view === 'History';
					only = null;
				}}
				class="hidden min-h-11 cursor-pointer px-2 aria-pressed:bg-obsidian aria-pressed:text-paper lg:block"
				>{view}</button
			>
		{/each}
		<button
			type="button"
			onclick={goToCurrent}
			class="ml-auto min-h-11 cursor-pointer text-swiss-brand underline underline-offset-2"
			>Current event</button
		>
	</div>
	<div class={history ? 'lg:hidden' : ''}>
		<ReplayEventsMap {lines} {steps} {moments} {position} {only} onfilter={filter} />
	</div>
	<div class={history ? '' : 'lg:hidden'}>
		<div
			bind:this={historyHeading}
			class="flex min-h-14 scroll-mt-[6em] flex-wrap items-center justify-between gap-x-3 px-5 [overflow-wrap:anywhere]"
		>
			<h3 class="text-[17px] font-bold">
				{only ? `Events of ${PLAIN_NAMES[only]}` : 'Event history'}
			</h3>
			{#if only}
				<button
					type="button"
					bind:this={showAll}
					onclick={() => (only = null)}
					class="min-h-11 cursor-pointer text-[15px] font-semibold text-swiss-brand underline underline-offset-2"
					>Show all</button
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
