<script lang="ts">
	import { formatScore } from './format';

	let { score }: { score: number | null } = $props();

	const value = $derived(formatScore(score));
</script>

{#if value === null}
	<span class="text-swiss-muted tabular-nums">—</span>
{:else}
	<span class="whitespace-nowrap">
		<span class="text-swiss-ink tabular-nums">{value}</span>
		<span class="text-swiss-ink">/ 5</span>
	</span>
{/if}
