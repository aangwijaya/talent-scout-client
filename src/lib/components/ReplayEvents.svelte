<script lang="ts">
	import { onMount } from 'svelte';
	import type { NodeId } from '$lib/server/api/types';
	import Dialog from './Dialog.svelte';
	import { PLAIN_NAMES } from './graph-copy';
	import { stepNumber, type GraphStep, type Moment } from './graph-replay';

	type Props = {
		/** Gets the focus back. */
		opener: HTMLElement;
		steps: GraphStep[];
		moments: Moment[];
		position: number;
		onpick: (position: number) => void;
		onclose: () => void;
	};

	let { opener, steps, moments, position, onpick, onclose }: Props = $props();

	let dialog: Dialog;
	let only = $state<NodeId | null>(null);
	const current = $derived(moments[position - 1]?.step);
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
	<div class="lg:hidden">
		<h3 class="px-5 pt-4 text-[17px] font-bold">Steps</h3>
		<p class="px-5 text-[15px] text-swiss-muted">Tap a step to see its events.</p>
		<ol data-steps class="mt-2 grid grid-cols-2 border-t border-swiss-line">
			{#each steps as { id, status } (id)}
				<li class="border-b border-swiss-line odd:border-r">
					<button
						type="button"
						aria-pressed={only === id}
						onclick={() => (only = only === id ? null : id)}
						class={[
							'flex size-full min-h-14 cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[15px] leading-tight -outline-offset-2',
							only === id
								? 'bg-obsidian text-paper'
								: id === current
									? 'bg-lemon-zest'
									: 'hover:bg-swiss-wash'
						]}
					>
						<span aria-hidden="true" class="font-bold tabular-nums">{stepNumber(steps, id)}</span>
						<span class="min-w-0">
							<span class="block font-semibold">{PLAIN_NAMES[id]}</span>
							<span class="block text-[14px]">{status}</span>
						</span>
					</button>
				</li>
			{/each}
		</ol>
		<div class="flex min-h-14 flex-wrap items-center justify-between gap-x-3 px-5">
			<h3 class="text-[17px] font-bold">
				{only ? `Events of ${PLAIN_NAMES[only]}` : 'Event history'}
			</h3>
			{#if only}
				<button
					type="button"
					onclick={() => (only = null)}
					class="min-h-11 cursor-pointer text-[15px] font-semibold text-swiss-brand underline underline-offset-2"
					>Show all</button
				>
			{/if}
		</div>
	</div>
	<ol data-events class="border-t border-swiss-line">
		{#each rows as { moment, at } (at)}
			<li class="border-b border-swiss-line">
				<button
					type="button"
					aria-current={at === position ? 'step' : undefined}
					data-autofocus={at === position ? '' : undefined}
					onclick={() => pick(at)}
					class={[
						'flex min-h-14 w-full cursor-pointer gap-4 px-5 py-3 text-left [overflow-wrap:anywhere] -outline-offset-2',
						at === position ? 'bg-lemon-zest' : 'hover:bg-swiss-wash'
					]}
				>
					<span
						aria-hidden="true"
						class={[
							'w-7 shrink-0 text-[18px] leading-tight font-bold tabular-nums',
							at === position ? 'text-obsidian' : 'text-royal-violet'
						]}>{stepNumber(steps, moment.step)}</span
					>
					<span class="min-w-0 flex-1">
						<span class="block text-[16px] leading-snug font-semibold">{moment.title}</span>
						{#if moment.detail}
							<span class="block text-[15px] leading-snug">{moment.detail}</span>
						{/if}
						{#if moment.raw}
							<span class="mt-0.5 block font-mono text-[13px]">{moment.raw}</span>
						{/if}
					</span>
					{#if moment.time}
						<span class="shrink-0 font-mono text-[13px] leading-6">{moment.time}</span>
					{/if}
				</button>
			</li>
		{/each}
		{#if rows.length === 0}
			<li class="px-5 py-4 text-[15px]">This step has no events yet.</li>
		{/if}
	</ol>
</Dialog>
