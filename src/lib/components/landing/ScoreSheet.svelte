<script lang="ts">
	import { HERO } from './hero';

	let { onquote }: { onquote: (event: MouseEvent) => void } = $props();

	const sample = [
		{ name: HERO.criterion, score: HERO.score, weight: 3 },
		{ name: 'Problem solving', score: 4, weight: 3 },
		{ name: 'Communication', score: 3, weight: 1 },
		{ name: 'Ownership', score: null, weight: 1 }
	];
	const points = sample.reduce((sum, row) => sum + (row.score ?? 0) * row.weight, 0);
	const weight = sample.reduce((sum, row) => sum + (row.score === null ? 0 : row.weight), 0);
	const average = points / weight;
</script>

<div
	class="sheet relative min-w-0 border border-swiss-line bg-swiss-card p-3.5 text-[14px] min-[360px]:text-[15px] lg:col-span-7 lg:p-[2.5vw] lg:text-[18px]"
>
	<p class="text-body-sm font-bold">Maya Chen · Rubric v1</p>
	<div class="my-4 flex flex-wrap items-center justify-between gap-2 font-bold">
		<span>Weighted score</span><strong
			class="text-[32px] leading-none tracking-tight lg:text-[60px]"
			>{average.toFixed(1)} / 5</strong
		>
	</div>
	<table aria-label="Sample rubric" class="w-full text-right tabular-nums max-[360px]:text-[13px]">
		<thead><tr><th>Criterion</th><th>Score</th><th>Weight</th><th>Points</th></tr></thead>
		<tbody>
			{#each sample as row (row.name)}
				<tr>
					<th scope="row">
						{row.name}
						{#if row.name === HERO.criterion}
							<a
								id="system-design-score"
								href="#system-design-quote"
								aria-label="See quote for {row.name}"
								onclick={onquote}
								class="flex min-h-11 w-fit items-center text-swiss-brand underline underline-offset-4"
								>See quote</a
							>
						{/if}
					</th>
					{#if row.score === null}<td colspan="3"
							><mark class="bg-swiss-highlight text-swiss-ink">Needs your review</mark></td
						>
					{:else}<td>{row.score}/5</td><td>× {row.weight}</td><td>{row.score * row.weight}</td>{/if}
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="my-4 text-body-sm text-swiss-muted">
		{points} points ÷ {weight} total weight ≈ <b>{average.toFixed(2)}</b>, rounded to
		<b>{average.toFixed(1)}</b>. Ownership is excluded.
	</p>
</div>

<style>
	.sheet {
		background-image: var(--grain);
		box-shadow:
			0 4px 1px var(--color-paper),
			0 6px 2px var(--color-ash),
			0 10px 1px var(--color-paper),
			var(--shadow-card);
	}
	thead th {
		font-size: 0.86em;
		color: var(--color-swiss-muted);
	}
	.sheet::after {
		content: '';
		position: absolute;
		left: -1px;
		top: -19px;
		width: 28%;
		height: 18px;
		background: var(--color-blush);
		clip-path: polygon(0 0, 90% 0, 100% 100%, 0 100%);
	}
	th,
	td {
		padding: 13px 0;
		border-bottom: 1px solid var(--color-swiss-line);
	}
	th:first-child {
		text-align: left;
	}
</style>
