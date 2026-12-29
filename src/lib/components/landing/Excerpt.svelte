<script lang="ts">
	import { hashLink } from '$lib/scroll';
	import { HERO } from './hero';
	let {
		showingEvidence,
		quoteJump,
		onback
	}: { showingEvidence: boolean; quoteJump: number; onback: (event: MouseEvent) => void } =
		$props();

	let quote: HTMLQuoteElement;
	$effect(() => {
		const highlight = showingEvidence && quoteJump > 0;
		quote.classList.remove('quote-jump');
		if (highlight) {
			// Flush the removed class so a repeat activation restarts the CSS animation.
			void quote.offsetWidth;
			quote.classList.add('quote-jump');
		}
	});

	const highlight = 'sequential scan over 40 million rows.';
	const [before, after] = HERO.answer.replace('fixed it', 'fixed\u00a0it').split(highlight);
	const why =
		'The candidate checked the query plan, identified the missing index and explained the fix. For full marks, this sample rubric also asks for a measured improvement.';
</script>

<section
	id="excerpt"
	aria-labelledby="excerpt-title"
	class="relative isolate py-5 pb-8 lg:grid lg:grid-cols-12 lg:items-start lg:gap-[1.5vw] lg:pt-[3.5vw] lg:pb-[4.5vw]"
>
	<h2
		id="excerpt-title"
		class="mb-3 flex flex-row-reverse items-center justify-end gap-2.5 font-bold lg:col-span-2 lg:block lg:text-[15px] lg:leading-[18px]"
	>
		Interview excerpt
		<svg aria-hidden="true" viewBox="0 0 140 146" class="w-10 lg:mt-5 lg:w-3/4">
			<g stroke="currentColor" stroke-width="2"
				><path class="fill-cobalt" d="M8 26L97 8l21 109-89 18Z" /><path
					class="fill-blush"
					d="M20 18l90-8 11 111-90 8Z"
				/><path class="fill-swiss-card" d="M35 20h75l17 17v94H35Z" /><path
					class="fill-lilac-mist"
					d="M110 20v17h17"
				/><path d="M49 84h60M49 94h48M49 104h55M49 114h34" /></g
			><path d="M48 74h65" class="stroke-swiss-highlight" stroke-width="9" /><path
				fill="currentColor"
				d="M49 64V50l8-10h8l-6 10h6v14Zm22 0V50l8-10h8l-6 10h6v14Z"
			/></svg
		>
	</h2>
	<div
		class="quote relative border border-swiss-line bg-swiss-card p-[17px] shadow-card lg:col-span-7 lg:p-[1.85vw] lg:pr-[3.4vw]"
	>
		<p class="border-b border-swiss-line pr-4 pb-3 text-base font-semibold lg:pr-0 lg:pb-3.5">
			{HERO.question}
		</p>
		<p class="mt-3 text-[14px] leading-[18px] font-bold lg:mt-[13px] lg:text-[15px]">
			Candidate answer
		</p>
		<blockquote
			id="system-design-quote"
			tabindex="-1"
			bind:this={quote}
			class="mt-2 text-[18px] leading-[1.31] font-[510] tracking-[-.02em] lg:text-[clamp(21px,1.75vw,29px)] lg:font-[530] lg:tracking-[-.024em] lg:text-balance"
		>
			“{before}<mark class="bg-swiss-highlight text-swiss-ink">{highlight}</mark>{after}”
		</blockquote>
		{#if showingEvidence}
			<a
				href="#system-design-score"
				onclick={onback}
				class="inline-flex min-h-11 items-center font-semibold text-swiss-brand underline underline-offset-4"
			>
				Back to {HERO.criterion}
			</a>
		{/if}
		<p class="mt-4 hidden max-w-[55ch] text-base leading-[1.42] lg:block">
			<b>Why {HERO.score} out of 5?</b>
			{why}
		</p>
	</div>
	<div
		class="rating relative mt-[17px] ml-[6%] grid grid-cols-[auto_1fr] items-center gap-x-3.5 border-t-4 border-swiss-stroke bg-swiss-card px-4 pt-3 pb-1 shadow-card lg:col-span-3 lg:mt-0 lg:ml-3 lg:block lg:border-t-[6px] lg:p-[1.6vw]"
	>
		<p class="col-start-2 font-bold lg:text-[15px] lg:leading-[18px]">{HERO.criterion}</p>
		<strong
			class="row-span-2 row-start-1 block text-[41px] leading-none tracking-[-.04em] lg:mt-3 lg:text-[7vw] lg:leading-[.94] lg:font-[710]"
			>{HERO.score}<span class="text-[.6em]">/5</span></strong
		>
		<div aria-hidden="true" class="flex h-[7px] gap-1 lg:mt-4 lg:h-3 lg:gap-1.5">
			{#each [1, 2, 3, 4, 5] as n (n)}<span
					class={['flex-1', n <= HERO.score ? 'bg-swiss-stroke' : 'bg-swiss-line']}
				></span>{/each}
		</div>
		<a
			href="#evidence"
			{@attach hashLink({ focus: true, hash: true })}
			class="col-span-2 mt-3 flex min-h-11 items-center border-t-2 border-dashed border-swiss-line text-base font-[650] underline decoration-swiss-brand underline-offset-4 lg:mt-[19px] lg:pt-3.5"
			>Replay the check</a
		>
	</div>
	<details class="mt-2 ml-[6%] lg:hidden">
		<summary class="flex min-h-11 cursor-pointer items-center justify-between font-bold"
			>Why {HERO.score} out of 5?</summary
		>
		<p>{why}</p>
	</details>
</section>

<style>
	blockquote {
		scroll-margin-top: 1rem;
	}
	blockquote:focus {
		outline: 2px solid var(--color-swiss-focus);
		outline-offset: 3px;
	}
	@media (prefers-reduced-motion: no-preference) {
		blockquote:global(.quote-jump) {
			animation: highlight-quote 550ms ease-out;
		}
	}
	@keyframes highlight-quote {
		from {
			background-color: color-mix(in srgb, var(--color-swiss-highlight) 38%, transparent);
		}
		to {
			background-color: transparent;
		}
	}

	.quote,
	.rating {
		background-image: var(--grain);
	}
	.quote::before,
	.quote::after {
		position: absolute;
		content: '';
	}
	.quote::before {
		inset: 0;
		z-index: -1;
		background: var(--color-blush);
		box-shadow: 0 0 0 1px var(--color-swiss-line);
		transform: translate(3px, 6px) rotate(-1.4deg);
	}
	.quote::after {
		box-sizing: content-box;
		top: -15px;
		right: 22px;
		width: 14px;
		height: 51px;
		border: 3px solid var(--color-slate);
		border-radius: 16px;
		transform: rotate(9deg);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 26%, 44% 26%, 44% 14%, 0 14%);
	}
	summary::after {
		content: '+';
		color: var(--color-swiss-brand);
		font-size: 22px;
	}
	details[open] summary::after {
		content: '−';
	}
	@media (max-width: 63.999rem) {
		.quote::after {
			height: 39px;
			width: 12px;
			border-width: 2px;
			right: 14px;
			top: -13px;
		}
		.quote::before {
			transform: translate(2px, 4px) rotate(-1deg);
		}
	}
</style>
