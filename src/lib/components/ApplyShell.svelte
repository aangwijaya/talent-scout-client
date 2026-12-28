<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Logo from './Logo.svelte';
	import Stages from './Stages.svelte';

	type Props = {
		space?: 'apply' | 'interview';
		stage?: ComponentProps<typeof Stages>['state'];
		children: Snippet;
	};

	let { space = 'apply', stage, children }: Props = $props();

	const COLUMN = 'mx-auto w-[90%] max-w-[1320px] sm:w-[89%]';
	const TOP = { apply: 'pt-9 lg:pt-15', interview: 'pt-12 lg:pt-15' };
</script>

<div class="applicant flex min-h-dvh flex-col text-base text-body">
	<!-- Positioned, or `main` paints its background over the shadow. -->
	<header class="relative z-20 border-b border-swiss-line bg-swiss-card shadow-hover">
		<div class={[COLUMN, 'flex h-[60px] items-center sm:h-[74px]']}><Logo /></div>
	</header>
	<main
		class={[
			'flex-1 bg-swiss-canvas',
			space === 'apply' ? 'pb-16' : 'pb-12 lg:pb-[70px]',
			stage ? 'pt-[26px] lg:pt-9' : TOP[space]
		]}
	>
		<div class={COLUMN}>
			{#if stage}<Stages state={stage} />{/if}
			{@render children()}
		</div>
	</main>
</div>
