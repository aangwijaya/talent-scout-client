<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import { onMount, tick } from 'svelte';
	import Markdown from '$lib/markdown/Markdown.svelte';
	import { renderMarkdown } from '$lib/markdown/render';
	import { isPlainClick, scrollToElement } from '$lib/scroll';
	import Button from './Button.svelte';

	type Props = {
		source: string;
		/** Height of the collapsed body in px; the body collapses only when it is taller. */
		collapsedHeight?: number;
		fade?: number;
		toc?: boolean;
		/** Names the section for screen readers; the text itself starts right under the job title. */
		title?: string;
		class?: string;
	};

	let {
		source,
		collapsedHeight = 300,
		fade = 72,
		toc = false,
		title = 'Job description',
		class: className
	}: Props = $props();

	const COPY = {
		toc: 'On this page',
		more: 'Show full description',
		less: 'Show less'
	};
	/** A plain description up to this many characters is set as the large lead paragraph. */
	const LEAD_MAX = 400;

	const uid = $props.id();
	const ids = { title: `${uid}-title`, toc: `${uid}-toc`, body: `${uid}-body` };

	const allHeadings = $derived(renderMarkdown(source).headings);
	const headings = $derived(toc ? allHeadings : []);
	// From the source, never the measured height: the type size would change the height back.
	const lead = $derived(allHeadings.length === 0 && source.length <= LEAD_MAX);

	/** About 24px per line, so the server render guesses right before the browser can measure. */
	function estimateLong(text: string): boolean {
		const lines = text
			.split('\n')
			.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 70)), 0);
		return lines * 24 > collapsedHeight;
	}

	let measured = $state<boolean | null>(null);
	let expanded = $state(false);
	let content = $state<HTMLDivElement>();

	const long = $derived(measured ?? estimateLong(source));
	const collapsed = $derived(long && !expanded);

	onMount(() => {
		if (!content) return;
		const el = content;
		// Some slack, so a description just over the limit doesn't hide one line behind a button.
		const observer = new ResizeObserver(() => {
			measured = el.scrollHeight > collapsedHeight + 24;
		});
		observer.observe(el);
		return () => observer.disconnect();
	});

	async function jump(event: MouseEvent, id: string) {
		if (!isPlainClick(event) || !document.getElementById(id)) return;
		event.preventDefault();
		if (collapsed) {
			expanded = true;
			await tick();
		}
		const target = document.getElementById(id);
		if (target) scrollToElement(target, { hash: true });
	}
</script>

<section
	aria-labelledby={ids.title}
	class={[
		'swiss-markdown description flex max-w-[680px] flex-col gap-4',
		lead && 'lead',
		className
	]}
>
	<h2 id={ids.title} class="sr-only">{title}</h2>

	{#if headings.length >= 3}
		<nav aria-labelledby={ids.toc} class="border-y border-line py-2">
			<p id={ids.toc} class="pt-1 text-body-sm font-bold">{COPY.toc}</p>
			<ul class="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-5">
				{#each headings as heading (heading.id)}
					<li>
						<a
							href="#{heading.id}"
							onclick={(event) => jump(event, heading.id)}
							class="flex min-h-11 min-w-11 items-center text-base font-semibold text-brand-strong underline-offset-2 hover:underline"
						>
							{heading.text}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}

	<div class="relative">
		<div
			id={ids.body}
			bind:this={content}
			data-collapsed={collapsed}
			class={collapsed ? 'overflow-hidden' : undefined}
			style:max-height={collapsed ? `${collapsedHeight}px` : undefined}
		>
			<Markdown {source} />
		</div>
		{#if collapsed}
			<div
				aria-hidden="true"
				class="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-b from-transparent to-swiss-canvas"
				style:height="{fade}px"
			></div>
		{/if}
	</div>

	{#if long}
		<Button
			variant="secondary"
			aria-expanded={expanded}
			aria-controls={ids.body}
			onclick={() => (expanded = !expanded)}
			class="self-start"
		>
			{#if expanded}
				{COPY.less}<ChevronUp size={16} aria-hidden="true" />
			{:else}
				{COPY.more}<ChevronDown size={16} aria-hidden="true" />
			{/if}
		</Button>
	{/if}
</section>

<style>
	.description :global(.md :is(p, ul, ol)) {
		font-size: var(--text-base);
		color: var(--color-ink);
	}
	.description :global(.md h2) {
		font-size: 21px;
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: -0.025em;
	}
	.description :global(.md h3) {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.2;
	}
	.lead :global(.md :is(p, ul, ol)) {
		font-size: 18px;
		line-height: 1.44;
		letter-spacing: -0.018em;
	}
	@media (width >= 64rem) {
		.lead :global(.md :is(p, ul, ol)) {
			font-size: clamp(19px, 1.6vw, 24px);
			line-height: 1.48;
		}
	}
</style>
