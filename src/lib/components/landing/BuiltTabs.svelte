<script lang="ts">
	const TABS = [
		{
			name: 'Loop',
			text: 'Produce, check, correct. Code checks the plan, every quote and the time limits, and sends a step back with the reason.'
		},
		{
			name: 'Graph',
			text: 'Ten typed steps, joined only where data flows. Every step is stored as an event, so any interview can be replayed.'
		},
		{
			name: 'Multi-agent',
			text: 'A Planner, an Interviewer, a Judge and a Scorer, each with its own prompt and job, plus two advisory steps.'
		},
		{
			name: 'Multi-model',
			text: 'Each AI step names its own model in a config file, so each one can run on a different model.'
		}
	];

	/** The id of the section heading that names the tablist. */
	let { labelledby }: { labelledby: string } = $props();

	const id = $props.id();
	let selected = $state(0);
	let tabs = $state<HTMLButtonElement[]>([]);

	function select(index: number) {
		selected = (index + TABS.length) % TABS.length;
		tabs[selected].focus();
	}

	function onkeydown(event: KeyboardEvent) {
		const moves: Record<string, number> = {
			ArrowRight: selected + 1,
			ArrowLeft: selected - 1,
			Home: 0,
			End: TABS.length - 1
		};
		if (!(event.key in moves)) return;
		event.preventDefault();
		select(moves[event.key]);
	}
</script>

<div class="flex flex-col gap-5">
	<div
		role="tablist"
		aria-labelledby={labelledby}
		tabindex="-1"
		{onkeydown}
		class="grid grid-cols-2 gap-1 self-start rounded-[22px] bg-subtle p-1 sm:flex sm:rounded-full"
	>
		{#each TABS as tab, index (tab.name)}
			<button
				bind:this={tabs[index]}
				type="button"
				role="tab"
				id="{id}-tab-{index}"
				aria-selected={selected === index}
				aria-controls="{id}-panel"
				tabindex={selected === index ? 0 : -1}
				onclick={() => (selected = index)}
				class={[
					'h-11 cursor-pointer rounded-full px-5 text-body-sm font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 active:scale-[0.98]',
					selected === index ? 'bg-ink text-card' : 'text-body hover:bg-card'
				]}>{tab.name}</button
			>
		{/each}
	</div>
	<div
		role="tabpanel"
		id="{id}-panel"
		aria-labelledby="{id}-tab-{selected}"
		tabindex="0"
		class="max-w-[60ch] rounded-card text-[17px] text-body outline-hidden focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2"
	>
		<p>{TABS[selected].text}</p>
	</div>
</div>
