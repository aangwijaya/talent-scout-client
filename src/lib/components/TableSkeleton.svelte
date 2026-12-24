<script lang="ts">
	type Props = { label: string; rows?: number };

	let { label, rows = 3 }: Props = $props();

	const block = 'block rounded-full bg-swiss-line motion-safe:animate-pulse';
</script>

<!-- Sized like the real cells: name over email, a badge, a score (DESIGN.md §3 loading state). -->
<div aria-busy="true" class="overflow-hidden bg-swiss-card">
	<p role="status"><span class="sr-only">{label}</span></p>
	<div class="h-12 bg-swiss-line motion-safe:animate-pulse max-lg:hidden"></div>
	{#each { length: rows }, row (row)}
		<div
			class="flex min-h-16 items-center gap-6 border-b border-swiss-line px-4 py-3 max-lg:min-h-40 max-lg:flex-col max-lg:items-start max-lg:gap-3"
		>
			<div class="flex w-full min-w-0 flex-1 flex-col gap-2">
				<span class={[block, 'h-3.5 w-40 max-w-full']}></span>
				<span class={[block, 'h-3 w-56 max-w-full']}></span>
			</div>
			<span class={[block, 'h-6 w-20']}></span>
			<span class={[block, 'h-3.5 w-14 max-sm:hidden']}></span>
		</div>
	{/each}
</div>
