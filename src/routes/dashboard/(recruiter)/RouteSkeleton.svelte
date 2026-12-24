<script lang="ts">
	import TableSkeleton from '$lib/components/TableSkeleton.svelte';
	import type { SkeletonKind } from './skeleton';

	let { kind }: { kind: SkeletonKind } = $props();

	const LABELS = {
		review: 'Loading application',
		form: 'Loading job form',
		run: 'Loading graph run'
	} as const;
	const fill = $derived(kind === 'run' || kind === 'review' ? 'bg-subtle' : 'bg-swiss-line');
	const bar = $derived(['block rounded-full motion-safe:animate-pulse', fill]);
	const box = $derived([
		'block motion-safe:animate-pulse',
		fill,
		kind === 'form' ? 'rounded-badge' : 'rounded-input'
	]);
</script>

{#snippet header(pills: boolean)}
	<div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
		<div class="flex flex-col gap-2">
			<span class={[bar, 'h-4 w-40']}></span>
			<span class={[bar, 'h-7 w-56 max-w-full']}></span>
			<span class={[bar, 'h-4 w-72 max-w-full']}></span>
		</div>
		{#if pills}
			<div class="grid grid-cols-2 gap-2 lg:flex">
				<span class={[bar, 'h-11 lg:h-9 lg:w-28']}></span>
				<span class={[bar, 'h-11 lg:h-9 lg:w-28']}></span>
			</div>
		{/if}
	</div>
{/snippet}

{#if kind === 'jobs' || kind === 'applicants'}
	<div aria-hidden="true" class="mb-4 grid grid-cols-1 gap-5">
		{#if kind === 'applicants'}<span class={[bar, 'h-11 w-52']}></span>{/if}
		<div class="flex flex-wrap items-center justify-between gap-4">
			<span class={[bar, kind === 'jobs' ? 'h-12 w-24' : 'h-12 w-96 max-w-full']}></span>
			<span class={[bar, kind === 'jobs' ? 'h-11 w-28' : 'h-11 w-72 max-w-full']}></span>
		</div>
		{#if kind === 'applicants'}<span class={[bar, 'h-11 w-56']}></span>{/if}
		{#if kind === 'applicants'}
			<div class="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-2.5 lg:hidden">
				{#each ['w-12', 'w-14'] as width (width)}
					<div>
						<span class={[bar, 'h-4', width]}></span>
						<span
							class="skeleton-select mt-1 block h-11 rounded-sm bg-swiss-line motion-safe:animate-pulse"
						></span>
					</div>
				{/each}
			</div>
		{/if}
		<div
			class={[
				'flex gap-4 border-b border-swiss-line pb-2',
				kind === 'applicants' && 'max-lg:hidden'
			]}
		>
			<span class={[bar, 'h-11 w-36']}></span><span class={[bar, 'h-11 w-28']}></span>
		</div>
	</div>
	<TableSkeleton label={kind === 'jobs' ? 'Loading jobs' : 'Loading applicants'} />
{:else}
	<div aria-busy="true" class="flex flex-col gap-6">
		<p role="status"><span class="sr-only">{LABELS[kind]}</span></p>
		{#if kind === 'review'}
			{@render header(true)}
			<!-- Below 1024px the two columns stack under the Transcript/Scores tab bar. -->
			<span class={[bar, 'h-12 lg:hidden']}></span>
			<div class="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
				<div class="flex flex-col gap-4 rounded-panel border border-line bg-card p-4 lg:col-span-7">
					{#each ['w-2/3', 'ml-auto w-1/2', 'w-3/4', 'ml-auto w-2/5'] as width, index (index)}
						<span class={[box, 'h-16', width]}></span>
					{/each}
				</div>
				<div class="flex flex-col gap-4 lg:col-span-5">
					<div class="flex flex-col gap-3 rounded-panel border border-line bg-card p-4">
						<span class={[bar, 'h-3 w-24']}></span>
						<span class={[bar, 'h-7 w-20']}></span>
					</div>
					<div class="flex flex-col gap-3 rounded-panel border border-line bg-card p-4">
						<span class={[bar, 'h-3 w-28']}></span>
						<span class={[bar, 'h-4 w-3/4']}></span>
					</div>
					<div class="flex flex-col gap-4 rounded-panel border border-line bg-card p-4">
						{#each [1, 2, 3] as row (row)}
							<div class="flex flex-col gap-2">
								<div class="flex items-center justify-between gap-4">
									<span class={[bar, 'h-4 w-32']}></span>
									<span class={[bar, 'h-5 w-12']}></span>
								</div>
								<span class={[bar, 'h-1.5']}></span>
							</div>
						{/each}
					</div>
				</div>
			</div>
		{:else if kind === 'form'}
			<div class="flex items-end justify-between">
				<div class="grid gap-5">
					<span class={[bar, 'h-4 w-32']}></span><span class={[bar, 'h-12 w-44']}></span>
				</div>
				<span class={[bar, 'h-11 w-56 max-lg:hidden']}></span>
			</div>
			<div class="job-columns">
				<div class="job-details relative grid gap-5">
					<span class={[bar, 'h-7 w-32']}></span>
					<span class={[box, 'h-12']}></span>
					<span class={[box, 'h-40']}></span>
					<span class={[box, 'h-12']}></span>
					<span class={[bar, 'h-6 w-3/4']}></span>
				</div>
				<div class="grid gap-5">
					<span class={[bar, 'h-7 w-28']}></span>
					{#each [1, 2, 3] as row (row)}
						<div class="grid gap-3 border-t border-swiss-line pt-5">
							<span class={[box, 'h-12']}></span><span class={[box, 'h-20']}></span>
						</div>
					{/each}
				</div>
			</div>
			<div class="job-actions lg:hidden">
				<span class={[bar, 'h-11 flex-1']}></span><span class={[bar, 'h-11 flex-[2]']}></span>
			</div>
		{:else}
			{@render header(false)}
			<div class="flex flex-col gap-4 lg:flex-row">
				<span class={[box, 'h-[480px] flex-1']}></span>
				<div class="flex flex-col gap-3 lg:w-80">
					{#each [1, 2, 3, 4] as row (row)}
						<span class={[bar, 'h-4']}></span>
					{/each}
				</div>
			</div>
		{/if}
	</div>
{/if}
