<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from '$lib/components/Logo.svelte';

	let { children }: { children: Snippet } = $props();

	const COLUMN = 'mx-auto w-[90%] max-w-[1320px] sm:w-[89%]';
</script>

<div class="applicant flex min-h-dvh flex-col text-base text-body">
	<header class="border-b border-swiss-line bg-swiss-card shadow-hover">
		<div class={[COLUMN, 'flex h-[60px] items-center sm:h-[74px]']}><Logo /></div>
	</header>
	<main class="flex-1 bg-swiss-canvas pt-9 pb-16 lg:pt-15">
		<div class={COLUMN}>{@render children()}</div>
	</main>
</div>
