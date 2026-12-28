<script lang="ts">
	import TableSkeleton from '$lib/components/TableSkeleton.svelte';
	import type { SkeletonKind } from './skeleton';

	let { kind }: { kind: SkeletonKind } = $props();

	const LABELS = {
		review: 'Loading application',
		form: 'Loading job form',
		run: 'Loading graph run'
	} as const;
	const fill = 'bg-swiss-line';
	const bar = $derived(['block rounded-full motion-safe:animate-pulse', fill]);
	const box = $derived([
		'block motion-safe:animate-pulse',
		fill,
		kind === 'form' ? 'rounded-badge' : 'rounded-input'
	]);
</script>

{#if kind === 'jobs' || kind === 'applicants'}
	<div aria-hidden="true" class="mb-4 grid grid-cols-1 gap-5">
		{#if kind === 'applicants'}<span class={[bar, 'h-11 w-52']}></span>{/if}
		<div class="flex flex-wrap items-center justify-between gap-4">
			<span class={[bar, kind === 'jobs' ? 'h-12 w-24' : 'h-12 w-96 max-w-full']}></span>
			<span class={[bar, kind === 'jobs' ? 'h-11 w-28' : 'h-11 w-72 max-w-full']}></span>
		</div>
		{#if kind === 'applicants'}<span class={[bar, 'h-11 w-56']}></span>{/if}
		<div class="flex flex-wrap gap-1.5">
			{#each kind === 'jobs' ? ['w-20', 'w-24', 'w-28'] : ['w-20', 'w-24', 'w-36'] as width (width)}
				<span class={['h-11 bg-swiss-line motion-safe:animate-pulse', width]}></span>
			{/each}
		</div>
		{#if kind === 'applicants'}
			<div class="lg:hidden">
				<span class={[bar, 'h-4 w-12']}></span>
				<span
					class="skeleton-select mt-1 block h-11 w-32 rounded-sm bg-swiss-line motion-safe:animate-pulse"
				></span>
			</div>
		{/if}
	</div>
	<TableSkeleton label={kind === 'jobs' ? 'Loading jobs' : 'Loading applicants'} />
{:else}
	<div aria-busy="true" class={['flex flex-col', kind !== 'run' && 'gap-6']}>
		<p role="status"><span class="sr-only">{LABELS[kind]}</span></p>
		{#if kind === 'review'}
			<div class="flex flex-col gap-4">
				<span class={[bar, 'h-4 w-64 max-w-full']}></span>
				<div class="flex items-center justify-between">
					<span class={[bar, 'h-11 w-80 max-w-full']}></span>
					<div class="job-actions">
						<span class={[bar, 'h-11 max-lg:flex-1 lg:w-28']}></span>
						<span class={[bar, 'h-11 max-lg:flex-1 lg:w-28']}></span>
					</div>
				</div>
				<span class={[bar, 'h-4 w-[560px] max-w-full']}></span>
				<span class={[bar, 'h-4 w-72 max-w-full']}></span>
			</div>
			<!-- Below 1024px: the score bar, the tabs, then the transcript alone. -->
			<div class="review-columns">
				<div class="flex h-[86px] items-center bg-swiss-ink px-5 lg:col-start-2">
					<span class="h-5 w-28 bg-swiss-muted motion-safe:animate-pulse"></span>
				</div>
				<span class={[bar, 'my-4 h-9 lg:hidden']}></span>
				<div class="flex flex-col gap-5 lg:col-start-1 lg:row-span-3 lg:row-start-1">
					{#each ['w-4/5', 'ml-auto w-3/4', 'w-4/5', 'ml-auto w-3/4'] as width, index (index)}
						<span class={[box, 'h-24', width]}></span>
					{/each}
				</div>
				<div class="review-paper pt-4 max-lg:hidden lg:col-start-2">
					{#each [1, 2, 3, 4] as row (row)}
						<div class="flex items-center justify-between gap-6 py-5">
							<span class={[bar, 'h-4 w-1/2']}></span>
							<span class={[bar, 'h-4 w-12']}></span>
						</div>
					{/each}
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
			<div aria-hidden="true" class="pb-3">
				<div class="flex h-11 items-center">
					<span class={[bar, 'h-4 w-28']}></span>
				</div>
				<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
					<div class="flex h-12 items-center gap-3 max-lg:w-full">
						<span class={[bar, 'h-8 w-36']}></span>
						<span class={[bar, 'h-6 w-20']}></span>
					</div>
					<div class="flex h-12 items-center gap-4 sm:gap-6">
						<span class={[bar, 'h-4 w-24']}></span>
						<span class={[bar, 'h-4 w-24']}></span>
					</div>
				</div>
			</div>
			<span class="block h-[560px] bg-obsidian max-sm:-mx-[5.5556%] sm:max-lg:-mx-[6.1798%]"></span>
		{/if}
	</div>
{/if}
