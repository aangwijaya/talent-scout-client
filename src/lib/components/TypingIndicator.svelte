<script lang="ts">
	let { first = false }: { first?: boolean } = $props();

	const COPY = {
		interviewer: 'AI interviewer',
		firstLabel: 'The interviewer is preparing your first question',
		label: 'The interviewer is typing',
		firstCaption: 'Preparing your first question…'
	};
</script>

<div class="flex flex-col gap-2.5 border-t border-line pt-5">
	<b class="leading-[1.2] text-brand-strong" aria-hidden="true">{COPY.interviewer}</b>
	<div class="flex min-h-[26px] flex-wrap items-center gap-x-3">
		<div
			role="status"
			aria-label={first ? COPY.firstLabel : COPY.label}
			class="flex items-center gap-[5px]"
		>
			{#each [0, 200, 400] as delay (delay)}
				<span
					data-dot
					class="size-[7px] rounded-full bg-helper opacity-60 motion-safe:animate-[typing-dot_1.2s_ease-in-out_infinite]"
					style:animation-delay="{delay}ms"
				></span>
			{/each}
		</div>
		{#if first}
			<p class="text-body-sm text-muted" aria-hidden="true">{COPY.firstCaption}</p>
		{/if}
	</div>
</div>

<style>
	@keyframes -global-typing-dot {
		0%,
		100% {
			opacity: 0.25;
		}
		50% {
			opacity: 1;
		}
	}
</style>
