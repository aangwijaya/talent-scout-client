<script lang="ts">
	import { tick } from 'svelte';
	import { applyAction } from '$app/forms';
	import { resolve } from '$app/paths';
	import Excerpt from '$lib/components/landing/Excerpt.svelte';
	import ScoreSheet from '$lib/components/landing/ScoreSheet.svelte';
	import type { ComponentProps } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import Dialog from '$lib/components/Dialog.svelte';
	import LinkPreview from '$lib/components/LinkPreview.svelte';
	import LoginForm from '$lib/components/LoginForm.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import SampleReplay from '$lib/components/landing/SampleReplay.svelte';
	import { followHashLink, hashLink, isPlainClick, scrollToElement } from '$lib/scroll';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The sign-in dialog (client#134): the sign-in page's copy, posting to its action.
	const SIGN_IN = {
		title: 'Sign in',
		description: 'Sign in to explore the sample jobs.',
		failed: 'Could not sign in right now. Please try again.'
	};
	let signInDialog: ReturnType<typeof Dialog>;
	let signInError = $state<string | null>(null);
	// Bumped on close so the next open starts with an empty field.
	let signInKey = $state(0);

	/** A plain left click opens the dialog; modified clicks still follow the link. */
	function openSignIn(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		signInDialog.open(event.currentTarget);
	}

	// The landing has no `form` prop, so a failure is shown here instead of through `update()`.
	// `key` is the dialog opening the request was sent from: once that is closed, only a redirect
	// still applies, so a late error doesn't show the next time the dialog opens.
	const submitSignIn =
		(key: number): ComponentProps<typeof LoginForm>['onresult'] =>
		async ({ result }) => {
			if (result.type === 'redirect') return applyAction(result);
			if (key !== signInKey) return;
			const error = result.type === 'failure' ? result.data?.error : undefined;
			signInError = typeof error === 'string' ? error : SIGN_IN.failed;
		};
	const copy = {
		title: 'Talent Scout: an AI first-interview demo',
		description:
			'A portfolio project: an AI interviewer that scores answers against a rubric with quotes as evidence, while a person makes every decision.'
	};

	const repos = [
		{ name: 'talent-scout-server', text: 'Go · Graph runner, checks and API' },
		{
			name: 'talent-scout-client',
			text: 'SvelteKit · Dashboard, interview and run viewer'
		}
	];

	const signIn = resolve('/dashboard/login');
	let showingEvidence = $state(false);

	function showEvidence(event: MouseEvent) {
		if (followHashLink(event, { focus: true, hash: true })) showingEvidence = true;
	}

	async function returnToScore(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		// The Back link sits above the row: remove it first, or the page moves after the scroll is set.
		showingEvidence = false;
		await tick();
		const score = document.getElementById('system-design-score');
		if (score) scrollToElement(score, { block: 'center', focus: true, hash: true });
	}
	const jump = hashLink({ focus: true, hash: true });
	const primary = 'shadow-md lg:px-[22px] lg:text-base';
	const links = [
		['#review', 'Sample review', 'Review'],
		['#built', 'How it’s built', 'How it works'],
		['#code', 'Code', 'Code']
	];
</script>

<svelte:head>
	<title>{copy.title}</title>
</svelte:head>
<LinkPreview title={copy.title} description={copy.description} path="/" />

{#snippet arrow(angle: -45 | -90)}
	<svg
		aria-hidden="true"
		viewBox="0 0 24 24"
		class="size-5 shrink-0 lg:size-[1.16em]"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
	>
		<path transform="rotate({angle} 12 12)" d="M3 12H21M14 5L21 12L14 19" />
	</svg>
{/snippet}

<Dialog
	bind:this={signInDialog}
	title={SIGN_IN.title}
	description={SIGN_IN.description}
	onclose={() => {
		signInError = null;
		signInKey++;
	}}
>
	{#key signInKey}
		<LoginForm
			action={signIn}
			error={signInError}
			demoPassword={data.demoPassword}
			demoHeading="h3"
			onresult={submitSignIn(signInKey)}
		/>
	{/key}
</Dialog>

<div
	id="top"
	class="bg-swiss-canvas text-base leading-[1.43] text-swiss-ink lg:text-[18px] lg:leading-[1.42]"
>
	<div class="mast bg-swiss-card shadow-md">
		<header
			class="wrap grid grid-cols-[minmax(0,1fr)_auto] items-center justify-between gap-x-3 border-b border-swiss-line pt-4 pb-3.5 lg:flex lg:py-5"
		>
			<a href="#top" class="flex min-h-11 items-center [&>span]:whitespace-normal" {@attach jump}
				><Logo /></a
			>
			<a
				href={signIn}
				class="mobile-sign-in inline-flex min-h-11 min-w-14 items-center justify-end font-semibold whitespace-nowrap underline underline-offset-4 lg:hidden"
				aria-haspopup="dialog"
				onclick={openSignIn}>Sign in</a
			>
			<nav aria-label="Main" class="tickets">
				{#each links as [href, desktop, phone] (href)}
					<a {href} class="ticket" {@attach jump}>
						<span class="ticket-face">
							<span class="hidden lg:inline">{desktop}</span>
							<span class="lg:hidden">{phone}</span>
						</span>
					</a>
				{/each}
				<a
					href={signIn}
					class="ticket sign-in hidden lg:block"
					aria-haspopup="dialog"
					onclick={openSignIn}
				>
					<span class="ticket-face">Sign in</span>
				</a>
			</nav>
		</header>
		<div
			class="wrap grid gap-[18px] pt-[22px] pb-6 lg:grid-cols-12 lg:items-center lg:gap-[1.5vw] lg:pt-[3.6vw] lg:pb-[4.25vw]"
		>
			<h1
				class="col-span-full text-[min(12.4vw,80px)] leading-none font-[760] tracking-[-.04em] lg:col-span-8 lg:text-[min(7vw,96px)] lg:leading-[.99] lg:font-[770]"
			>
				From answer <br />to
				<span class="relative"
					>evidence<svg
						class="absolute -bottom-[.08em] left-0 w-full fill-swiss-highlight"
						viewBox="0 0 400 12"
						aria-hidden="true"><path d="M0 7 Q146 -3 397 4L393 8Q167 5 5 12Z" /></svg
					></span
				>.
			</h1>
			<div class="lg:col-span-4 lg:text-[clamp(18px,1.45vw,24px)] lg:tracking-[-.02em]">
				<p class="hidden lg:block">
					AI scores each interview against your rubric and shows the exact words behind each score.
					You decide who moves forward.
				</p>
				<p class="lg:hidden">
					AI interviews applicants and shows the exact quotes behind each score. You decide who
					moves forward.
				</p>
				<Button
					href="#demo"
					variant="primary"
					class="mt-4 text-base tracking-normal lg:mt-[18px] lg:h-13 {primary}"
					{@attach jump}>Try the demo</Button
				>
			</div>
		</div>
	</div>

	<main class="wrap">
		<Excerpt {showingEvidence} onback={returnToScore} />
		<section id="built" class="section">
			<h2 class="lg:col-span-6">How the evidence <br />gets checked.</h2>
			<p class="intro lg:col-span-5 lg:col-start-8">
				The AI proposes a score. Code checks that the quoted words appear in the transcript. You
				decide whether the score is justified.
			</p>
			<div
				id="evidence"
				role="region"
				aria-label="Sample interview replay"
				class="min-w-0 max-lg:-mx-[5.5556%] lg:col-span-full"
			>
				<SampleReplay />
			</div>
			<div
				class="grid gap-3 lg:col-span-10 lg:col-start-3 lg:grid-cols-[1fr_2fr] lg:gap-8 lg:border-t lg:border-swiss-line lg:pt-5"
			>
				<a
					href="#review"
					{@attach jump}
					class="self-start font-bold underline decoration-swiss-brand underline-offset-4"
					>See the recruiter’s view</a
				>
				<p>
					Every step is recorded for replay. The planner, interviewer, judge and scorer can each use
					a different model. Code checks their outputs. You make the hiring decision.
				</p>
			</div>
		</section>
		<section id="review" class="section">
			<h2 class="mb-5 text-balance lg:col-span-9 lg:col-start-4">Where judgment comes in.</h2>
			<ScoreSheet onquote={showEvidence} />
			<div class="grid content-start gap-6 lg:col-span-4 lg:col-start-9">
				<p>
					<b>Weighted by your rubric</b>Each criterion gets a score from 1 to 5. You set its weight.
				</p>
				<p>
					<b>Missing evidence</b>If a quote still fails verification after retries, the criterion
					goes to you for review and stays out of the total.
				</p>
				<p><b>Input method</b>Typing, pasting or speaking never changes the score.</p>
			</div>
		</section>
		<section id="demo" class="section">
			<h2 class="lg:col-span-5">Try the demo.</h2>
			<div class="lg:col-span-7">
				{#if data.demoJobId}
					<p class="mb-5 bg-swiss-highlight px-5 py-4 text-[15px]">
						<strong>Public demo.</strong> Anyone can read what you submit. Use fictional details and a
						sample CV.
					</p>
				{/if}
				<div class="choice">
					<div>
						<h3>Review an interview</h3>
						<p>Compare applicants, inspect a score and replay the evidence check.</p>
					</div>
					<Button
						href={signIn}
						variant="primary"
						class={['choice-action', primary]}
						aria-haspopup="dialog"
						onclick={openSignIn}>Sign in</Button
					>
				</div>
				{#if data.demoJobId}
					<div class="choice">
						<div>
							<h3>Try an interview</h3>
							<p>
								Apply with a sample CV and answer by <span class="whitespace-nowrap"
									>chat or voice</span
								>.
							</p>
						</div>
						<Button
							href={resolve('/apply/[jobId]', { jobId: data.demoJobId })}
							variant="secondary"
							class="choice-action text-base">Start application</Button
						>
					</div>
				{/if}
			</div>
		</section>
		<section id="code" class="section">
			<h2 class="lg:col-span-5 lg:col-start-3">Source code.</h2>
			<div class="lg:col-span-5">
				{#each repos as repo (repo.name)}
					<a
						href="https://github.com/aangwijaya/{repo.name}"
						target="_blank"
						rel="noopener noreferrer"
						class="flex items-center justify-between gap-3 border-t border-swiss-line py-4"
					>
						<span><b>{repo.name}</b>{repo.text}</span><span class="shrink-0 text-swiss-brand"
							>{@render arrow(-45)}</span
						>
					</a>
				{/each}
			</div>
		</section>
	</main>
	<footer
		class="wrap flex flex-wrap items-center justify-between gap-x-4 border-t border-swiss-line py-5 text-body-sm lg:text-base"
	>
		<a href="#top" class="max-lg:w-full" {@attach jump}><Logo /></a>
		<a href="https://github.com/aangwijaya" target="_blank" rel="noopener noreferrer"
			>Built by Aang Wijaya Sakti</a
		>
		<a href="#top" class="gap-1 font-bold" {@attach jump}>Back to top {@render arrow(-90)}</a>
	</footer>
</div>

<style>
	#top {
		--grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='paper'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23paper)' opacity='.065'/%3E%3C/svg%3E");
		overflow-wrap: anywhere;
	}
	.wrap {
		width: min(90%, 1560px);
		margin: auto;
	}
	.section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 20px;
		padding: 38px 0;
		border-top: 1px solid var(--color-swiss-line);
	}
	h2 {
		font-size: clamp(28px, 8.7vw, 54px);
		line-height: 1;
		letter-spacing: -0.04em;
		font-weight: 760;
	}
	h3,
	b {
		display: block;
		font-size: 1.18em;
		letter-spacing: -0.02em;
		line-height: 1.3;
		margin-bottom: 5px;
		font-weight: 710;
	}
	.mast,
	.choice {
		background-image: var(--grain);
	}
	.tickets {
		display: flex;
		width: 100%;
		grid-column: 1 / -1;
		flex-wrap: wrap;
		gap: 5px;
		margin-top: 14px;
	}
	.ticket {
		--ticket-color: var(--color-ticket-lilac);
		--tilt: -1.8deg;
		--perforation: color-mix(in srgb, var(--color-obsidian) 40%, transparent);
		flex: 1 1 auto;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.15;
		text-decoration: none;
	}
	.ticket:nth-child(2) {
		--ticket-color: var(--color-ticket-blush);
		--tilt: 1.8deg;
	}
	.ticket:nth-child(3) {
		--ticket-color: var(--color-ticket-yellow);
	}
	.ticket.sign-in {
		--ticket-color: var(--color-obsidian);
		--tilt: 1.8deg;
		--perforation: color-mix(in srgb, var(--color-paper) 65%, transparent);
		color: var(--color-paper);
	}
	.ticket-face {
		position: relative;
		display: flex;
		min-height: 44px;
		height: 100%;
		align-items: center;
		justify-content: center;
		padding: 6px 6px 6px 17px;
		text-align: center;
		overflow-wrap: anywhere;
		background: var(--ticket-color) var(--grain);
		box-shadow: inset 0 -2px color-mix(in srgb, var(--color-obsidian) 16%, transparent);
		mask:
			radial-gradient(circle at left, transparent 4px, black 4.5px) left / 51% 100% no-repeat,
			radial-gradient(circle at right, transparent 4px, black 4.5px) right / 51% 100% no-repeat;
	}
	.ticket-face::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 12px;
		border-inline-start: 1px dashed var(--perforation);
	}
	.ticket:focus-visible {
		outline: 2px solid var(--color-swiss-focus);
		outline-offset: 3px;
	}
	.mobile-sign-in:is(:hover, :active, :focus-visible) {
		text-decoration-color: var(--color-swiss-highlight);
		text-decoration-thickness: 4px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ticket-face {
			transition: transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.ticket:focus-visible .ticket-face {
			transform: translateY(-4px) rotate(var(--tilt));
		}
		@media (hover: hover) {
			.ticket:hover .ticket-face {
				transform: translateY(-4px) rotate(var(--tilt));
			}
		}
		.ticket:active .ticket-face {
			transform: translateY(2px);
		}
	}
	.choice {
		--leaf: var(--color-lilac-mist);
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 16px;
		border-inline-start: 4px solid var(--leaf);
		background-color: var(--color-swiss-card);
		box-shadow: var(--shadow-card);
		padding: 16px 16px 5px;
	}
	.choice + .choice {
		--leaf: var(--color-blush);
	}
	.choice p {
		text-wrap: pretty;
	}
	@media (width < 64rem) {
		.choice :global(.choice-action) {
			position: static;
			align-self: flex-start;
			border: none;
			background: transparent;
			box-shadow: none;
			padding-inline: 0;
			color: var(--color-swiss-ink);
			text-decoration: underline;
			text-underline-offset: 4px;
		}
		.choice :global(.choice-action)::after {
			content: '';
			position: absolute;
			inset: 0;
		}
		.choice:focus-within {
			outline: 2px solid var(--color-swiss-focus);
			outline-offset: 3px;
		}
		.choice:is(:hover, :active, :focus-within) :global(.choice-action) {
			text-decoration-color: var(--color-swiss-highlight);
			text-decoration-thickness: 3px;
		}
	}
	footer a,
	#built a {
		display: flex;
		align-items: center;
		min-height: 44px;
		min-width: 44px;
	}
	a:not(.ticket):hover {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	/* `:where` keeps this weaker than the replay's own outline, which is lemon on its dark plot. */
	:where(#top) :global(:focus-visible) {
		outline: 2px solid var(--color-swiss-focus);
		outline-offset: 3px;
	}
	@media (min-width: 64rem) {
		.section {
			grid-template-columns: repeat(12, minmax(0, 1fr));
			gap: 1.5vw;
			padding: 5vw 0;
		}
		h2 {
			font-size: min(4.65vw, 80px);
			font-weight: 710;
			line-height: 0.94;
		}
		.intro {
			font-size: 1em;
			align-self: end;
		}
		.tickets {
			width: auto;
			flex-wrap: nowrap;
			gap: 6px;
			margin-top: 0;
		}
		.ticket-face {
			padding: 6px 20px 6px 32px;
		}
		.ticket-face::before {
			left: 16px;
		}
		.choice {
			padding: 24px 20px;
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 3vw;
		}
	}
</style>
