<script lang="ts">
	import { applyAction } from '$app/forms';
	import { resolve } from '$app/paths';
	import Code from '@lucide/svelte/icons/code';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import type { ComponentProps } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import DemoAccess from '$lib/components/DemoAccess.svelte';
	import Dialog from '$lib/components/Dialog.svelte';
	import LoginForm from '$lib/components/LoginForm.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import ApplicantSteps from '$lib/components/landing/ApplicantSteps.svelte';
	import BuiltTabs from '$lib/components/landing/BuiltTabs.svelte';
	import HeroPlayer from '$lib/components/landing/HeroPlayer.svelte';
	import ReviewSample from '$lib/components/landing/ReviewSample.svelte';
	import RunLine from '$lib/components/landing/RunLine.svelte';
	import { hashLink, isPlainClick } from '$lib/scroll';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The sign-in dialog (client#134): the sign-in page's copy, posting to its action.
	const SIGN_IN = {
		title: 'Sign in',
		description: 'Recruiter dashboard. Enter the team password.',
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

	// The public demo landing (K-R10, option B). All copy is the approved copy, word for word.
	const copy = {
		title: 'Talent Scout: an AI first-interview demo',
		description:
			'A portfolio project: an AI interviewer that scores answers against a rubric with quotes as evidence, while a person makes every decision.',
		chip: 'Portfolio project, live demo'
	};

	// Link previews (LinkedIn, chat apps) read these; their image URL has to be absolute.
	const SITE = 'https://talentscout-id.vercel.app';
	const preview = {
		image: `${SITE}/og.png`,
		alt: 'Talent Scout: a sample review with a score per criterion and the quote behind it'
	};

	const repos = [
		{ name: 'talent-scout-server', text: 'Go: graph runner, checks, API', short: 'Go' },
		{
			name: 'talent-scout-client',
			text: 'SvelteKit: dashboard, interview, run viewer',
			short: 'SvelteKit'
		}
	];

	const signIn = resolve('/dashboard/login');
	const lead = $derived(!data.demoJobId);
	const press =
		'outline-hidden active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:transition-transform';
	const onInk = `${press} focus-visible:ring-card focus-visible:ring-offset-ink`;
	const h2 = 'font-extrabold text-ink';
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

{#snippet chip(className: string)}
	<span
		class="h-[26px] items-center rounded-full px-3 text-[13px] font-semibold text-muted {className}"
		>{copy.chip}</span
	>
{/snippet}

<header class="landing-grid bg-wash">
	<div class="col-[content] flex h-15 items-center justify-between gap-4 lg:h-16">
		<div class="flex items-center gap-4">
			<Logo />
			{@render chip('hidden bg-card sm:inline-flex')}
		</div>
		<Button href={signIn} variant="primary" onclick={openSignIn}>Sign in</Button>
	</div>
</header>

<main class="bg-canvas">
	<!-- 1. Hero: the player hangs past the band into the demo block -->
	<div class="landing-grid bg-wash pt-4 pb-10 lg:pt-14 lg:pb-16">
		<div
			class="col-[content] grid grid-cols-[minmax(0,1fr)] lg:col-[content-start/bleed-end] lg:grid-cols-subgrid"
		>
			<div class="flex flex-col gap-6 lg:col-span-7 lg:gap-8 lg:pr-10">
				{@render chip('inline-flex self-start bg-card sm:hidden')}
				<h1
					class="text-[48px] leading-[0.98] font-extrabold tracking-[-1.2px] text-ink lg:text-[80px] lg:tracking-[-2px]"
				>
					A first interview for every applicant.
				</h1>
				<div class="flex flex-col gap-6 pl-4 lg:pl-24">
					<p class="max-w-[56ch] text-[17px] leading-[1.55] text-body lg:text-[19px]">
						An AI interviewer asks by chat or voice. You get a 1 to 5 score per criterion, the quote
						it came from, and the final say.
					</p>
					<div class="flex items-center gap-2">
						<Button
							href="#demo"
							variant="primary"
							size="cta"
							class="flex-1 sm:flex-none {press}"
							{@attach hashLink({ focus: true, hash: true })}>Try the demo</Button
						>
						<!-- The variant hovers to `wash`, the band's own colour, so this one hovers to `card`. -->
						<Button
							href="#run"
							variant="ghost-brand"
							size="cta"
							class="hover:bg-card! {press}"
							{@attach hashLink({ focus: true, hash: true })}>Watch a run</Button
						>
					</div>
				</div>
			</div>
			<div
				class="relative z-10 mt-10 -mr-4 -mb-[72px] ml-6 sm:-mr-10 lg:col-[8/-1] lg:mt-[84px] lg:mr-0 lg:-mb-[150px] lg:ml-0 lg:w-full lg:max-w-[560px] lg:justify-self-end"
			>
				<HeroPlayer />
			</div>
		</div>
	</div>

	<!-- 2. Try the demo -->
	<section id="demo" aria-labelledby="demo-title" class="landing-grid scroll-mt-4">
		<div
			data-demo-block
			class="col-[full] row-start-1 grid grid-cols-subgrid bg-ink pt-[104px] pb-10 min-[1361px]:rounded-l-[28px] lg:col-[bleed-start/11] lg:rounded-r-[28px] lg:pt-16 lg:pb-12"
		>
			<div class="col-[content] flex flex-col gap-8 lg:col-[content-start/-1] lg:pr-[120px]">
				<div
					class={[
						'grid grid-cols-[minmax(0,1fr)] gap-8 lg:gap-10',
						!lead && 'lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]'
					]}
				>
					{#if !lead}
						<div class="flex flex-col gap-5">
							<h2
								id="demo-title"
								class="text-[34px] leading-none font-extrabold tracking-[-0.6px] text-card lg:text-[48px] lg:tracking-[-0.9px]"
							>
								Sit the interview yourself.
							</h2>
							<p class="text-[17px] text-wash">
								Apply to the demo job with a sample CV and answer by chat or voice. Anyone can read
								what you submit, so don't use your real CV.
							</p>
							<div class="lg:hidden"><ApplicantSteps layout="strip" /></div>
							<a
								href={resolve('/apply/[jobId]', { jobId: data.demoJobId! })}
								class="inline-flex h-12 items-center justify-center self-stretch rounded-full bg-card px-6 text-base font-semibold text-ink hover:bg-wash sm:self-start {onInk}"
								>Apply to the demo job</a
							>
						</div>
					{/if}
					<div
						class={[
							'flex gap-4',
							lead
								? 'flex-col items-start'
								: 'items-center lg:flex-col lg:items-start lg:border-l lg:border-wash/22 lg:pl-10'
						]}
					>
						<div class="min-w-0 flex-1 text-[15px] text-wash lg:flex-none">
							{#if lead}
								<h2
									id="demo-title"
									class="mb-4 text-[34px] leading-none font-extrabold tracking-[-0.6px] text-card lg:text-[48px] lg:tracking-[-0.9px]"
								>
									Or be the recruiter
								</h2>
								<span class="text-[17px]"
									>Sign in with the demo password shown when you sign in, then read the reviews and
									replay the runs.</span
								>
							{:else}
								<h3 class="inline text-[18px] font-extrabold text-card lg:mb-2 lg:block">
									Or be the recruiter
								</h3>
								<span class="font-extrabold text-card lg:hidden">.</span>
								<span class="hidden lg:inline"
									>Sign in with the demo password shown when you sign in, then read the reviews and
									replay the runs.</span
								><span class="lg:hidden">Read the reviews and replay the runs.</span>
							{/if}
						</div>
						<a
							href={signIn}
							onclick={openSignIn}
							class="inline-flex h-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-wash/50 px-5 text-body-sm font-semibold text-card hover:bg-card/10 touch:h-11 {onInk}"
							>Sign in</a
						>
					</div>
				</div>
				<p class="text-body-sm text-wash">
					Only one job is open. To try another role, sign in, post a job with your own criteria and
					apply through its link.
				</p>
			</div>
		</div>
		{#if !lead}
			<!-- Ends where the hero player ends, so the cards cascade under it. -->
			<div
				class="relative z-20 col-[10/bleed-end] row-start-1 mt-[168px] hidden self-start justify-self-end lg:block"
			>
				<ApplicantSteps layout="stack" />
			</div>
		{/if}
	</section>

	<!-- 3. Watch one interview run -->
	<section
		id="run"
		aria-labelledby="run-title"
		class="landing-grid mt-14 scroll-mt-4 lg:mt-[104px]"
	>
		<div class="col-[content] flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
			<h2
				id="run-title"
				class="{h2} text-[36px] leading-[0.98] tracking-[-0.8px] lg:text-[64px] lg:tracking-[-1.4px]"
			>
				Watch one interview run.
			</h2>
			<p class="max-w-[44ch] text-base text-body lg:text-[17px]">
				Ten steps on one line. In this run the scorer quoted a line that wasn't in the transcript,
				so the code sent it back.
			</p>
		</div>
		<div class="col-[content-start/bleed-end] mt-8 lg:mt-12">
			<RunLine />
		</div>
	</section>

	<!-- 4. Every score points at a line -->
	<section aria-labelledby="review-title" class="landing-grid mt-16 lg:mt-28">
		<div class="col-[content]"><ReviewSample titleId="review-title" /></div>
	</section>

	<!-- 5. Models produce. Code decides. You choose. -->
	<section aria-labelledby="built-title" class="landing-grid mt-14 lg:mt-28">
		<div
			class="col-[content] grid grid-cols-[minmax(0,1fr)] gap-6 border-t-2 border-ink pt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-12 lg:pt-12"
		>
			<h2
				id="built-title"
				class="{h2} text-[28px] leading-[1.1] tracking-[-0.5px] lg:col-span-2 lg:text-[40px] lg:tracking-[-0.8px]"
			>
				Models produce. Code decides. <span class="text-brand-strong">You choose.</span>
			</h2>
			<BuiltTabs labelledby="built-title" />
			<p class="self-start border-l-[3px] border-brand-strong pl-4 text-base text-body">
				<strong class="font-extrabold text-ink">The last step is yours.</strong>
				The AI never shortlists, rejects or emails an applicant<span class="hidden lg:inline"
					>, and hands you any criterion it can't back with a quote</span
				>.
			</p>
		</div>
	</section>

	<!-- 6. Read the code -->
	<section aria-labelledby="code-title" class="landing-grid mt-12 lg:mt-20">
		<div
			class="col-[content] flex flex-col gap-4 rounded-input bg-subtle p-5 lg:flex-row lg:items-center lg:gap-10 lg:p-6"
		>
			<h2 id="code-title" class="{h2} shrink-0 text-subheading">Read the code</h2>
			<ul class="flex flex-col gap-2 lg:flex-row lg:gap-8">
				{#each repos as repo (repo.name)}
					<li>
						<a
							href="https://github.com/aangwijaya/{repo.name}"
							target="_blank"
							rel="noopener noreferrer"
							class="flex min-h-12 items-center gap-3 rounded-card px-2 hover:bg-card focus-visible:ring-focus {press}"
						>
							<Code size={18} class="shrink-0 text-brand-strong" aria-hidden="true" />
							<span class="flex min-w-0 flex-wrap items-baseline gap-x-3 lg:flex-col lg:py-1">
								<span class="font-mono text-body-sm whitespace-nowrap text-ink">{repo.name}</span>
								<span class="text-body-sm text-muted"
									><span class="hidden lg:inline">{repo.text}</span><span class="lg:hidden"
										>{repo.short}</span
									></span
								>
							</span>
							<ExternalLink size={14} class="shrink-0 text-muted" aria-hidden="true" />
							<span class="sr-only">(opens in a new tab)</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</section>
</main>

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

<footer class="landing-grid mt-10 border-t border-line bg-canvas lg:mt-14">
	<div class="col-[content] flex items-center justify-between gap-4 py-5">
		<p class="flex flex-col text-body-sm text-muted sm:flex-row sm:gap-3">
			<span class="font-bold text-ink">Talent Scout</span>
			<span>An AI first-interview demo</span>
		</p>
		<a
			href="https://github.com/aangwijaya"
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-body-sm font-semibold text-brand-strong hover:bg-wash focus-visible:ring-focus {press}"
			>GitHub</a
		>
	</div>
</footer>

<style>
	/* `[margin] [overhang] [content] [overhang] [margin]`: a block bleeds by spanning into an
	   overhang track (`bleed-start` / `bleed-end`), never with `100vw`. The overhang fills the
	   space beside the 1120px content up to 120px (at least the gutter), so a bleed touches the
	   viewport edge up to 1360px (every bleed rounds its outer corners at the one shared value,
	   `min-[1361px]:` / `max-[1361px]:`) and above that only
	   the margins grow. A `clamp`, not `minmax`: with `minmax` the content and overhang tracks
	   would share the space, and the content would shrink below 1120px at 1280.
	   Twelve content columns let the demo block end at two thirds (line 11) of the content. */
	.landing-grid {
		--gutter: 16px;
		--overhang: clamp(var(--gutter), (100% - 1120px) / 2, 120px);
		display: grid;
		grid-template-columns:
			[full-start] minmax(0, 1fr)
			[bleed-start] var(--overhang)
			[content-start] repeat(12, minmax(0, calc(1120px / 12)))
			[content-end] var(--overhang)
			[bleed-end] minmax(0, 1fr)
			[full-end];
	}
	@media (min-width: 640px) {
		.landing-grid {
			--gutter: 40px;
		}
	}
</style>
