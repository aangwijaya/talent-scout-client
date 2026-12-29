<script lang="ts">
	import Check from '@lucide/svelte/icons/check';

	const labels = ['Application', 'Interview link', 'Interview'];
	const states = {
		form: { step: 0, text: 'Form' },
		received: { step: 1, text: 'Application received' },
		intro: { step: 1, text: 'Introduction' },
		interview: { step: 2, text: 'In progress' },
		finished: { step: 2, text: 'Finished' },
		timeout: { step: 2, text: "Time's up" },
		interrupted: { step: 2, text: 'Interrupted' }
	};

	let { state }: { state: keyof typeof states } = $props();
	const current = $derived(states[state]);
</script>

<ol
	role="list"
	aria-label="Application progress"
	class="mb-6 grid w-full max-w-[590px] list-none grid-cols-[repeat(auto-fit,minmax(min(100%,calc(5.75em+0.5rem)),1fr))] text-center text-body-sm leading-tight font-semibold sm:w-fit sm:grid-cols-[auto_auto_auto] sm:text-left"
>
	{#each labels as label, index (label)}
		{@const complete = index < current.step || state === 'finished'}
		<li
			aria-current={index === current.step ? 'step' : undefined}
			class="flex min-w-0 flex-col items-center gap-1 border-swiss-line-strong bg-ticket-gray px-1 py-2.5 not-last:border-e not-last:border-dashed aria-[current=step]:bg-ticket-yellow sm:flex-row sm:gap-2 sm:px-[18px]"
		>
			{#if complete}
				<Check size={16} aria-hidden="true" class="shrink-0" />
				{#if index < current.step}<span class="sr-only">Completed</span>{/if}
			{:else}
				<span aria-hidden="true" class="tabular-nums">0{index + 1}</span>
			{/if}
			<span class="min-w-0">
				{label}
				{#if index === current.step}
					<span class="block font-normal">{current.text}</span>
				{/if}
			</span>
		</li>
	{/each}
</ol>
