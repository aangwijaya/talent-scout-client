<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';

	type Props = {
		/** Space above and below the page: the interview sits closer to the header, as approved. */
		space?: 'apply' | 'interview' | 'chat';
		children: Snippet;
	};

	let { space = 'apply', children }: Props = $props();

	const COLUMN = 'mx-auto w-[90%] max-w-[1320px] sm:w-[89%]';
	const SPACE = {
		apply: 'pt-9 pb-16 lg:pt-15',
		interview: 'pt-12 pb-12 lg:pt-15 lg:pb-[70px]',
		chat: 'pt-[26px] pb-12 lg:pb-[70px]'
	};
</script>

<div class="applicant flex min-h-dvh flex-col text-base text-body">
	<!-- Positioned, or `main` paints its background over the shadow. -->
	<header class="relative z-20 border-b border-swiss-line bg-swiss-card shadow-hover">
		<div class={[COLUMN, 'flex h-[60px] items-center sm:h-[74px]']}><Logo /></div>
	</header>
	<main class={['flex-1 bg-swiss-canvas', SPACE[space]]}>
		<div class={COLUMN}>{@render children()}</div>
	</main>
</div>
