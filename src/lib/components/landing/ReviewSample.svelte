<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import InterviewerAvatar from '../InterviewerAvatar.svelte';

	let { titleId }: { titleId: string } = $props();

	// Static demo review (K-R10). Copy word for word from the spec.
	type Key = 'communication' | 'testing' | 'ownership';
	const CRITERIA: { key: Key; name: string; score: number | null; weight: string; note: string }[] =
		[
			{
				key: 'communication',
				name: 'Communication',
				score: 4,
				weight: 'High weight',
				note: 'Quote: I wrote a one-page postmortem the same day…'
			},
			{
				key: 'testing',
				name: 'Testing',
				score: 3,
				weight: 'Normal weight',
				note: 'Quote: We added a load test with production-sized data to CI…'
			},
			{
				key: 'ownership',
				name: 'Ownership',
				score: null,
				weight: '',
				note: 'Needs your review: no line in the transcript backs a score.'
			}
		];
	const TURNS: { question: string; answer: { text: string; quote?: Key }[] }[] = [
		{
			question: 'Tell me about a time something you shipped broke.',
			answer: [
				{ text: 'A release slowed our report page. ' },
				{
					text: 'I wrote a one-page postmortem the same day and walked support through it',
					quote: 'communication'
				},
				{ text: ', so they could answer customers.' }
			]
		},
		{
			question: 'How do you stop it happening again?',
			answer: [
				{
					text: 'We added a load test with production-sized data to CI, so a missing index now fails the build.',
					quote: 'testing'
				}
			]
		}
	];

	let picked = $state<Key>('communication');
	const current = $derived(CRITERIA.find((c) => c.key === picked)!);
</script>

{#snippet bars(filled: number)}
	<span class="flex gap-1" aria-hidden="true">
		{#each [1, 2, 3, 4, 5] as bar (bar)}
			<span class={['h-1.5 w-[26px] rounded-full', bar <= filled ? 'bg-brand' : 'bg-line']}></span>
		{/each}
	</span>
{/snippet}

<div
	class="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-0"
>
	<div class="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
		<h2
			id={titleId}
			class="text-[34px] leading-none font-extrabold tracking-[-0.8px] text-ink lg:text-[52px] lg:tracking-[-1px]"
		>
			Every score points at a line.
		</h2>
		<p class="max-w-[46ch] text-base text-body lg:text-[17px]">
			Pick a criterion. Its quote lights up in the transcript. A score no quote can back comes to
			you.
		</p>
	</div>

	<div
		class="relative z-10 flex w-full max-w-[440px] flex-col gap-4 self-start rounded-[24px] bg-card p-[22px] shadow-[0_20px_56px_color-mix(in_srgb,var(--color-ink)_12%,transparent)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-16 lg:-ml-[88px]"
	>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<span class="text-subheading font-extrabold text-ink">Raka Aditya</span>
			<span class="rounded-badge bg-wash px-2 py-0.5 text-caption font-semibold text-brand-strong"
				>Ready to review</span
			>
		</div>
		<p class="flex items-baseline gap-2">
			<span class="font-mono text-[36px] leading-none text-ink">3.6</span>
			<span class="text-body-sm text-muted">/ 5, weighted</span>
		</p>
		<div
			class="-mx-[22px] flex gap-2 overflow-x-auto px-[22px] lg:mx-0 lg:flex-col lg:gap-3 lg:px-0"
		>
			{#each CRITERIA as c (c.key)}
				{@const on = picked === c.key}
				{@const warn = c.score === null}
				<button
					type="button"
					aria-pressed={on}
					onclick={() => (picked = c.key)}
					class={[
						'flex shrink-0 cursor-pointer flex-col gap-2 rounded-input border-[1.5px] bg-card px-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 active:scale-[0.98] motion-safe:transition-transform max-lg:h-11 max-lg:justify-center max-lg:py-0 lg:py-3',
						warn ? 'border-warning' : 'border-line',
						on && (warn ? 'border-2 border-warning' : 'border-2 border-brand-strong'),
						on &&
							(warn
								? 'shadow-[0_0_0_5px_color-mix(in_srgb,var(--color-warning)_16%,transparent)]'
								: 'shadow-[0_0_0_5px_color-mix(in_srgb,var(--color-brand-strong)_16%,transparent)]'),
						on && 'lg:-translate-x-3.5'
					]}
				>
					<span class="flex items-center justify-between gap-3">
						<span class="text-body-sm font-bold text-ink lg:text-base">{c.name}</span>
						<span class="font-mono text-body-sm text-ink lg:text-base">
							{c.score === null ? '–' : `${c.score}/5`}
						</span>
					</span>
					{#if c.score !== null}
						<span class="hidden items-center justify-between gap-3 lg:flex">
							{@render bars(c.score)}
							<span class="text-caption text-helper">{c.weight}</span>
						</span>
					{:else}
						<span
							class="hidden items-center gap-1.5 self-start rounded-badge bg-warning-tint px-2 py-1 text-caption font-semibold text-warning-text lg:inline-flex"
						>
							<TriangleAlert size={14} aria-hidden="true" />Needs your review: no quote backs it
						</span>
					{/if}
				</button>
			{/each}
		</div>
		<p
			data-picked-note
			class={['text-body-sm lg:hidden', current.score === null ? 'text-warning-text' : 'text-body']}
		>
			{current.note}
		</p>
		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-card bg-ai-tint px-4 py-3"
		>
			<span class="text-body-sm font-bold text-ink">How answers were given</span>
			<span class="text-caption font-semibold text-ai-text">Mostly typed, advisory</span>
		</div>
	</div>

	<div
		class="-mx-4 flex flex-col gap-4 bg-subtle px-4 py-8 sm:-mx-10 sm:px-10 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:rounded-[28px] lg:py-8 lg:pr-[120px] lg:pl-8"
	>
		{#each TURNS as turn (turn.question)}
			<div class="flex flex-col gap-1.5">
				<span class="flex items-center gap-1.5 text-caption font-semibold text-muted">
					<InterviewerAvatar size="sm" />AI interviewer
				</span>
				<p
					class="max-w-[92%] self-start rounded-[6px_20px_20px_20px] border border-line bg-canvas px-4 py-3 text-base text-ink"
				>
					{turn.question}
				</p>
			</div>
			<p
				class="ml-auto max-w-[92%] rounded-[20px_6px_20px_20px] bg-card px-4 py-3 text-base text-ink shadow-hover"
			>
				{#each turn.answer as part (part.text)}{#if part.quote && part.quote === picked}<mark
							class="rounded-[4px] bg-highlight text-ink ring-2 ring-warning">{part.text}</mark
						>{:else}{part.text}{/if}{/each}
			</p>
		{/each}
	</div>
</div>
