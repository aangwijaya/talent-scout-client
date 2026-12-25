<script lang="ts">
	import { applyAction } from '$app/forms';
	import { resolve } from '$app/paths';
	import Menu from '@lucide/svelte/icons/menu';
	import Excerpt from '$lib/components/landing/Excerpt.svelte';
	import ScoreSheet from '$lib/components/landing/ScoreSheet.svelte';
	import type { ComponentProps } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import DemoAccess from '$lib/components/DemoAccess.svelte';
	import Dialog from '$lib/components/Dialog.svelte';
	import LoginForm from '$lib/components/LoginForm.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import SampleReplay from '$lib/components/landing/SampleReplay.svelte';
	import { hashLink, isPlainClick } from '$lib/scroll';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The sign-in dialog (client#134): the sign-in page's copy, posting to its action.
	const SIGN_IN = {
		title: 'Sign in',
		description: 'Enter your team password for the dashboard.',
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
		menuOpen = false;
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

	// Link previews (LinkedIn, chat apps) read these; their image URL has to be absolute.
	const SITE = 'https://talentscout.wijayasakti.workers.dev';
	const preview = {
		image: `${SITE}/og.png`,
		alt: 'Talent Scout: a sample review with a score per criterion and the quote behind it'
	};

	const repos = [
		{ name: 'talent-scout-server', text: 'Go · Graph runner, checks and API' },
		{
			name: 'talent-scout-client',
			text: 'SvelteKit · Dashboard, interview and run viewer'
		}
	];

	const signIn = resolve('/dashboard/login');
	let menuOpen = $state(false);
	let menu: HTMLButtonElement;
	const jump = hashLink({ focus: true, hash: true });
	const primary = 'shadow-md lg:px-[22px] lg:text-base';
	const links = [
		['#review', 'Sample review'],
		['#built', 'How it’s built'],
		['#code', 'Code']
	];
</script>

<svelte:head>
	<title>{copy.title}</title>
	<meta name="description" content={copy.description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Talent Scout" />
	<meta property="og:url" content="{SITE}/" />
	<meta property="og:title" content={copy.title} />
	<meta property="og:description" content={copy.description} />
	<meta property="og:image" content={preview.image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="627" />
	<meta property="og:image:alt" content={preview.alt} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

{#snippet navigation()}
	{#each links as [href, name] (href)}
		<a {href} onclick={() => (menuOpen = false)} {@attach jump}>{name}</a>
	{/each}
{/snippet}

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
		<DemoAccess password={data.demoPassword} heading="h3" />
		<LoginForm action={signIn} error={signInError} onresult={submitSignIn(signInKey)} />
	{/key}
</Dialog>
<svelte:window
	onkeydown={(event) => {
		if (menuOpen && event.key === 'Escape' && !document.querySelector('dialog[open]')) {
			menuOpen = false;
			menu.focus();
		}
	}}
/>

<div
	id="top"
	class="bg-swiss-canvas text-base leading-[1.43] text-swiss-ink lg:text-[18px] lg:leading-[1.42]"
>
	<div class="bg-swiss-card shadow-md">
		<header
			class="wrap flex min-h-[66px] flex-wrap items-center gap-2 border-b border-swiss-line lg:gap-[3vw] lg:py-6"
		>
			<a href="#top" class="mr-auto flex min-h-11 items-center" {@attach jump}><Logo /></a>
			<nav aria-label="Main" class="hidden text-base font-[620] lg:flex lg:gap-[3vw]">
				{@render navigation()}
			</nav>
			<Button
				href={signIn}
				variant="primary"
				class={primary}
				aria-haspopup="dialog"
				onclick={openSignIn}>Sign in</Button
			>
			<button
				bind:this={menu}
				type="button"
				aria-label="Menu"
				aria-expanded={menuOpen}
				aria-controls="navigation"
				onclick={() => (menuOpen = !menuOpen)}
				class="-mr-2 grid size-11 cursor-pointer place-items-center lg:hidden"
				><Menu size={24} /></button
			>
			<nav
				id="navigation"
				aria-label="Menu"
				class={[
					menuOpen ? 'flex' : 'hidden',
					'w-full flex-col pb-2 text-base font-[620] lg:hidden'
				]}
			>
				{@render navigation()}
			</nav>
		</header>
		<div
			class="wrap grid gap-[18px] pt-[26px] pb-6 lg:grid-cols-12 lg:items-center lg:gap-[1.5vw] lg:py-[3.5vw]"
		>
			<h1
				class="col-span-full text-[min(12.4vw,80px)] leading-none font-[760] tracking-[-.04em] lg:col-span-8 lg:text-[min(7vw,96px)] lg:leading-[.99] lg:font-[710]"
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
					AI scores each answer against your rubric and shows the exact quote. You make the
					decision.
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
		<Excerpt />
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
				<a href="#review" {@attach jump} class="self-start font-bold">See the recruiter’s view</a>
				<p>
					Every step is recorded for replay. The planner, interviewer, judge and scorer can each use
					a different model. Code checks their outputs. You make the hiring decision.
				</p>
			</div>
		</section>
		<section id="review" class="section">
			<h2 class="mb-5 text-balance lg:col-span-9 lg:col-start-4">Where judgment comes in.</h2>
			<ScoreSheet />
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
						<h3>Recruiter</h3>
						<p>Compare applicants, inspect a score and replay the evidence check.</p>
					</div>
					<Button
						href={signIn}
						variant="primary"
						class={primary}
						aria-haspopup="dialog"
						onclick={openSignIn}>Sign in</Button
					>
				</div>
				{#if data.demoJobId}
					<div class="choice">
						<div>
							<h3>Applicant</h3>
							<p>Apply with a sample CV and answer by chat or voice.</p>
						</div>
						<Button
							href={resolve('/apply/[jobId]', { jobId: data.demoJobId })}
							variant="secondary"
							class="text-base">Start application</Button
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
	.choice {
		display: flex;
		flex-direction: column;
		gap: 12px;
		border-top: 1px solid var(--color-swiss-line);
		padding: 20px 0;
	}
	nav a,
	footer a,
	#built a {
		display: flex;
		align-items: center;
		min-height: 44px;
		min-width: 44px;
	}
	a:hover {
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
		.choice {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 3vw;
		}
	}
</style>
