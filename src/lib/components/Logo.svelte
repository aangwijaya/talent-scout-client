<script lang="ts">
	let { size = 'md' }: { size?: 'md' | 'lg' } = $props();
</script>

<span
	class={[
		'inline-flex items-center gap-2 leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap text-swiss-ink sm:gap-2.5',
		size === 'lg'
			? 'text-[25px] sm:text-[32px]'
			: 'text-[19px] min-[356px]:text-[21px] sm:text-[25px]'
	]}
>
	<svg
		aria-hidden="true"
		viewBox="0 0 32 32"
		fill="currentColor"
		class="size-[1.2em] shrink-0 text-swiss-brand"
	>
		<path d="M0 0h14v14H0zM18 0h14v14H18zM0 18h14v14H0zM18 25l7-7 7 7-7 7z" />
	</svg>
	Talent Scout
</span>
