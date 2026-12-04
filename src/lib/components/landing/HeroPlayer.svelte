<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Button from '../Button.svelte';
	import InterviewerAvatar from '../InterviewerAvatar.svelte';
	import TypingIndicator from '../TypingIndicator.svelte';
	import { markHeroMounted } from '../../hero-ready';
	import { AFTER_TYPING, HERO, LAST_FRAME, LEAD_IN, TYPE_STEP, TYPE_TICK } from './hero';

	// The server renders the last frame, so the turn reads without JS. In the browser the turn
	// plays once from frame 0; `html.js` hides the server frame before paint (see the style).
	let frame = $state(LAST_FRAME);
	let typed = $state(HERO.answer.length);
	let started = $state(false);
	// Replay only exists when the turn can play: not on the server, not under reduced motion.
	let motion = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const at = (delay: number, run: () => void) => {
		timer = setTimeout(run, delay);
	};

	function play() {
		clearTimeout(timer);
		frame = 0;
		typed = 0;
		at(LEAD_IN[0], () => {
			frame = 1;
			at(LEAD_IN[1] - LEAD_IN[0], () => {
				frame = 2;
				at(LEAD_IN[2] - LEAD_IN[1], () => {
					frame = 3;
					type();
				});
			});
		});
	}

	function type() {
		if (typed < HERO.answer.length) {
			at(TYPE_TICK, () => {
				typed = Math.min(typed + TYPE_STEP, HERO.answer.length);
				type();
			});
			return;
		}
		at(AFTER_TYPING[0], () => {
			frame = 4;
			at(AFTER_TYPING[1] - AFTER_TYPING[0], () => {
				frame = 5;
				at(AFTER_TYPING[2] - AFTER_TYPING[1], () => (frame = LAST_FRAME));
			});
		});
	}

	$effect(() => {
		markHeroMounted(document.documentElement);
		started = true;
		motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (motion) play();
		return () => clearTimeout(timer);
	});

	const part = (text: string, from: number) => text.slice(0, Math.max(0, typed - from));
	const shown = $derived({
		before: part(HERO.before, 0),
		quote: part(HERO.quote, HERO.before.length),
		after: part(HERO.after, HERO.before.length + HERO.quote.length)
	});
	const appear = 'motion-safe:animate-[landing-in_0.4s_ease-out_both]';
</script>

<figure
	class="relative flex flex-col gap-4 rounded-l-[28px] bg-card p-6 shadow-[0_24px_64px_color-mix(in_srgb,var(--color-ink)_12%,transparent)] min-[1361px]:rounded-r-[28px]"
>
	<!-- Held at the Replay button's height, so the row doesn't jump when it appears after mount. -->
	<div class="flex min-h-10 items-center justify-between gap-3 touch:min-h-11">
		<span class="text-[13px] font-bold text-muted" aria-hidden="true">{HERO.header}</span>
		{#if motion}
			<Button variant="ghost" aria-label="Play the interview again" onclick={play}>
				<RotateCcw size={16} aria-hidden="true" />Replay
			</Button>
		{/if}
	</div>

	<div
		data-stage
		data-frame={frame}
		data-ssr={started ? undefined : ''}
		aria-hidden="true"
		class="flex min-h-[392px] flex-col gap-3"
	>
		{#if frame >= 1}
			<div class="flex flex-col gap-1.5 {appear}">
				<span class="flex items-center gap-1.5 text-caption font-semibold text-muted">
					<InterviewerAvatar size="sm" />AI interviewer
				</span>
				<p class="max-w-[92%] rounded-[6px_20px_20px_20px] bg-ai-tint px-4 py-3 text-base text-ink">
					{HERO.question}
				</p>
			</div>
		{/if}
		{#if frame === 2}
			<div class={appear}><TypingIndicator applicant /></div>
		{/if}
		{#if frame >= 3}
			<p
				class="ml-auto max-w-[92%] rounded-[20px_6px_20px_20px] border border-line bg-canvas px-4 py-3 text-[15px] text-ink"
			>
				<span class="relative block">
					{#if frame >= 4}
						<span class="absolute inset-0 text-transparent select-none"
							>{HERO.before}<mark class="bg-highlight text-transparent">{HERO.quote}</mark
							>{HERO.after}</span
						>
						<span
							class="absolute inset-0 hidden origin-right bg-canvas motion-safe:block motion-safe:animate-[landing-sweep_0.7s_ease-in-out_forwards]"
						></span>
					{/if}
					<span data-answer class="relative"
						>{shown.before}{#if frame >= 4}<mark class="bg-transparent text-ink">{HERO.quote}</mark
							>{:else}{shown.quote}{/if}{shown.after}</span
					>{#if frame === 3}<span
							class="relative ml-px inline-block h-[1.1em] w-0.5 translate-y-[0.2em] bg-brand-strong motion-safe:animate-[landing-caret_0.9s_steps(1)_infinite]"
						></span>{/if}
				</span>
			</p>
		{/if}
		{#if frame >= 5}
			<p
				class="inline-flex items-center gap-2 self-start rounded-full border-[1.5px] border-dashed border-line-strong px-3 py-1.5 text-[13px] font-bold text-success-text {appear}"
			>
				<Check size={16} />{HERO.check}
			</p>
		{/if}
		{#if frame >= 6}
			<div
				class="-ml-10 flex max-w-[360px] flex-col gap-2.5 rounded-panel bg-ink p-5 lg:-ml-16 {appear}"
			>
				<div class="flex items-baseline justify-between gap-3">
					<span class="text-[17px] font-bold text-card">{HERO.criterion}</span>
					<span class="font-mono text-[22px] leading-none text-card">{HERO.score}/5</span>
				</div>
				<span class="flex gap-1.5">
					{#each [0, 1, 2, 3, 4] as bar (bar)}
						<span class="h-[7px] w-[26px] overflow-hidden rounded-full bg-wash/20">
							{#if bar < HERO.score}
								<span
									class="block h-full origin-left rounded-full bg-brand motion-safe:animate-[landing-grow_0.4s_ease-out_both]"
									style:animation-delay="{bar * 120}ms"
								></span>
							{/if}
						</span>
					{/each}
				</span>
				<p class="text-body-sm text-wash">{HERO.rationale}</p>
			</div>
		{/if}
	</div>

	<figcaption class="sr-only">
		AI interviewer: {HERO.question} Applicant: {HERO.answer}
		{HERO.check}. {HERO.criterion}
		{HERO.score} of 5: {HERO.rationale}
	</figcaption>
</figure>

<style>
	/* Set in `app.html` before paint: with JS the turn starts from frame 0, so the server's last
	   frame must not flash first. Reduced motion keeps the last frame, so it stays visible. */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.js) [data-stage][data-ssr] {
			opacity: 0;
		}
	}
</style>
