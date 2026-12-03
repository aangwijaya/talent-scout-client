<script lang="ts">
	import { applyAction } from '$app/forms';
	import { resolve } from '$app/paths';
	import Code from '@lucide/svelte/icons/code';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import type { ComponentProps } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import DemoAccess from '$lib/components/DemoAccess.svelte';
	import Dialog from '$lib/components/Dialog.svelte';
	import GraphExcerpt from '$lib/components/GraphExcerpt.svelte';
	import InterviewerAvatar from '$lib/components/InterviewerAvatar.svelte';
	import LoginForm from '$lib/components/LoginForm.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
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

	// The public demo landing (client#130, Spec v2). All copy is the approved copy, word for word.
	const copy = {
		title: 'Talent Scout · an AI first-interview demo',
		description:
			'A portfolio project: an AI interviewer that scores answers against a rubric with quotes as evidence, while a person makes every decision.',
		quote:
			'The filter used customer and date with no matching index, so it was a sequential scan over 40 million rows.',
		demoNotice:
			'This is a public demo: anyone can read what you submit. Use a sample CV, not your real one.'
	};

	const notes = [
		{
			title: 'One score per criterion.',
			text: "Scored 1 to 5 against the criteria you wrote, weighted the way you set them. Each score comes with the quote it's based on."
		},
		{
			title: 'Gaps come to you.',
			text: "A code check confirms every quote is in the transcript. If it isn't, the scorer tries again; if it still can't back a score, that criterion is marked Needs your review and left out of the total."
		},
		{
			title: 'How each answer was given.',
			text: 'Typed, pasted or spoken, with the characters typed and pasted. Shown to you, never added to the score.'
		}
	];

	const parts = [
		{
			title: 'Loop.',
			text: 'Produce, check, correct. Code checks what the models return: the shape of the plan, every evidence quote against the transcript, the question and time limits. A failed check sends the step back with the reason.'
		},
		{
			title: 'Graph.',
			text: 'Ten typed steps (splitter, worker, code check, gate) joined only where data flows. Every step is stored as an event, so any interview can be replayed.'
		},
		{
			title: 'Multi-agent.',
			text: 'A Planner, an Interviewer, a Judge and a Scorer, each with its own prompt and job. Two advisory steps report how answers were given and rate spoken English.'
		},
		{
			title: 'Multi-model.',
			text: 'Each AI step names its own model in a config file, so the Planner, Interviewer, Judge and Scorer can each run on a different model.'
		}
	];

	const repos = [
		{
			name: 'aangwijaya/talent-scout-server',
			text: 'Go: the graph runner, the checks and the API'
		},
		{
			name: 'aangwijaya/talent-scout-client',
			text: 'SvelteKit: the dashboard, the interview and the run viewer'
		}
	];

	const signIn = resolve('/dashboard/login');
	const wrap = 'mx-auto max-w-[1120px] px-4 sm:px-10';
	const section = `${wrap} py-14 md:py-24`;
	const h2 = 'text-[26px] leading-tight font-extrabold tracking-[-0.3px] text-ink md:text-[36px]';
</script>

<svelte:head>
	<title>{copy.title}</title>
	<meta name="description" content={copy.description} />
</svelte:head>

{#snippet bar(filled: number)}
	<span class="flex gap-1">
		{#each [1, 2, 3, 4, 5] as segment (segment)}
			<span class={['h-1.5 w-5.5 rounded-full', segment <= filled ? 'bg-brand' : 'bg-line']}></span>
		{/each}
	</span>
{/snippet}

{#snippet pin(n: number, className = '')}
	<span
		class={[
			'flex size-[22px] shrink-0 items-center justify-center rounded-full bg-ink text-caption leading-none font-bold text-card',
			className
		]}
		aria-hidden="true">{n}</span
	>
{/snippet}

<header class="border-b border-line bg-card">
	<div class="{wrap} flex h-14 items-center justify-between">
		<Logo />
		<Button href={signIn} variant="primary" onclick={openSignIn}>Sign in</Button>
	</div>
</header>

<main class="bg-canvas">
	<!-- 1. Hero -->
	<div class="bg-wash">
		<div class="{wrap} grid gap-10 pt-10 pb-12 md:grid-cols-2 md:gap-12 md:pt-18 md:pb-20">
			<div class="flex flex-col gap-5">
				<p class="text-[15px] font-semibold text-brand-strong">A portfolio project · live demo</p>
				<h1
					class="text-[34px] leading-[1.1] font-extrabold tracking-[-0.5px] text-ink md:text-[50px]"
				>
					A 15-minute first interview for every applicant, scored against your rubric.
				</h1>
				<p class="text-[17px] leading-[1.55] text-body md:text-[19px]">
					Applicants answer an AI interviewer by chat or voice, on their own time. The recruiter
					gets the transcript, a 1–5 score for each criterion with the quote it came from, and the
					final say.
				</p>
				<div class="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
					<Button
						href="#demo"
						variant="primary"
						size="cta"
						class="w-full sm:w-auto"
						{@attach hashLink({ focus: true, hash: true })}>Try the demo ↓</Button
					>
					<!-- The variant hovers to `wash`, the band's own colour, so this one hovers to `card`. -->
					<Button
						href="#built"
						{@attach hashLink({ focus: true, hash: true })}
						variant="ghost-brand"
						size="cta"
						class="w-full hover:bg-card! sm:w-auto">How it's built ↓</Button
					>
				</div>
			</div>

			<figure class="flex flex-col gap-3 self-center">
				<div class="flex flex-col gap-4" aria-hidden="true">
					<div class="flex items-start gap-2.5">
						<InterviewerAvatar />
						<div class="flex min-w-0 flex-col gap-1">
							<span class="text-caption font-semibold text-muted">AI interviewer · Question</span>
							<p
								class="rounded-[20px] rounded-tl-[6px] border border-line bg-card px-4 py-3 text-[15px] text-body"
							>
								A report page got slow after a release. How did you find the cause?
							</p>
						</div>
					</div>
					<p
						class="ml-auto max-w-[88%] rounded-[20px] rounded-tr-[6px] bg-card px-4 py-3 text-[15px] text-ink shadow-hover"
					>
						I ran EXPLAIN ANALYZE before touching anything. <mark class="bg-highlight text-ink"
							>{copy.quote}</mark
						> A composite index fixed it.
					</p>
					<div class="ml-6 flex flex-col gap-3 rounded-panel border border-line bg-card p-4">
						<div class="flex items-center justify-between gap-3">
							<span class="text-base font-bold text-ink">System design</span>
							<span class="font-mono text-base text-ink">4/5</span>
						</div>
						{@render bar(4)}
						<p class="text-body-sm text-muted">
							Measured before changing anything and explained why the index fit the filter.
						</p>
						<p class="rounded-card bg-highlight px-3 py-2 text-body-sm text-ink">{copy.quote}</p>
					</div>
				</div>
				<figcaption class="text-[13px] text-muted">
					The score quotes the answer word for word, and the quote is checked against the
					transcript.
				</figcaption>
			</figure>
		</div>
	</div>

	<!-- 2. Try the demo: the only dark block on the page -->
	<section id="demo" aria-labelledby="demo-title" class="{wrap} scroll-mt-4 pt-14 md:pt-24">
		<div class="flex flex-col gap-6 rounded-[24px] bg-ink p-6 sm:p-12">
			<div class="flex flex-col gap-2">
				<h2
					id="demo-title"
					class="text-[26px] leading-tight font-extrabold tracking-[-0.3px] text-card md:text-[36px]"
				>
					Try the demo
				</h2>
				<p class="text-[17px] text-wash">Two sides of the same interview. Try one, or both.</p>
			</div>
			<div class={['grid gap-4 md:gap-6', data.demoJobId && 'md:grid-cols-2']}>
				{#if data.demoJobId}
					<div class="flex flex-col gap-4 rounded-panel bg-card p-5 sm:p-7">
						<p class="text-[13px] font-bold tracking-[0.4px] text-brand-strong uppercase">
							As an applicant
						</p>
						<p class="text-[17px] text-body">
							Apply to the demo job with a sample CV and take the interview by chat or voice.
						</p>
						<p class="rounded-card bg-wash px-4 py-3 text-body-sm text-ink">{copy.demoNotice}</p>
						<Button
							href={resolve('/apply/[jobId]', { jobId: data.demoJobId })}
							variant="primary"
							size="cta"
							class="mt-auto w-full sm:w-auto sm:self-start">Apply to the demo job</Button
						>
					</div>
				{/if}
				<div class="flex flex-col gap-4 rounded-panel bg-card p-5 sm:p-7">
					<p class="text-[13px] font-bold tracking-[0.4px] text-brand-strong uppercase">
						As the recruiter
					</p>
					<p class="text-[17px] text-body">
						Sign in with the demo password shown when you sign in, then read the reviews and replay
						the runs.
					</p>
					<Button
						href={signIn}
						onclick={openSignIn}
						variant="primary"
						size="cta"
						class="mt-auto w-full sm:w-auto sm:self-start">Sign in</Button
					>
				</div>
			</div>
			<p class="text-[15px] text-wash">
				Only one job is open for the demo. To try a different role, sign in as the recruiter, post a
				job with your own criteria, then apply through its link.
			</p>
		</div>
	</section>

	<!-- 3. What a review looks like -->
	<section id="sample" aria-labelledby="sample-title" class="{section} scroll-mt-4">
		<h2 id="sample-title" class={h2}>What a review looks like</h2>
		<div class="mt-8 grid items-start gap-10 md:mt-10 md:grid-cols-2 md:gap-12">
			<div
				class="flex flex-col gap-4 rounded-panel bg-card p-5 shadow-card sm:p-6"
				aria-hidden="true"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-[17px] font-extrabold text-ink">Raka Aditya</span>
					<StatusBadge status="review" />
				</div>
				<p class="flex items-baseline gap-2">
					<span class="font-mono text-[28px] leading-none text-ink">3.9</span>
					<span class="text-body-sm text-muted">/ 5, weighted</span>
				</p>
				<div class="relative flex flex-col gap-3 rounded-card border border-line p-4">
					{@render pin(1, 'absolute -top-[9px] -left-[9px]')}
					<div class="flex items-center justify-between gap-3">
						<span class="text-base font-bold text-ink">System design</span>
						<span class="font-mono text-base text-ink">4/5</span>
					</div>
					<div class="flex items-center justify-between gap-3">
						{@render bar(4)}
						<span class="text-caption text-helper">High weight</span>
					</div>
					<p class="rounded-card bg-highlight px-3 py-2 text-body-sm text-ink">
						The filter used customer and date with no matching index…
					</p>
				</div>
				<div class="relative flex flex-col gap-3 rounded-card border border-warning p-4">
					{@render pin(2, 'absolute -top-[9px] -left-[9px]')}
					<div class="flex items-center justify-between gap-3">
						<span class="text-base font-bold text-ink">Ownership</span>
						<span class="font-mono text-base text-muted">—</span>
					</div>
					<span><StatusBadge status="needs_manual" /></span>
				</div>
				<div
					class="relative flex flex-wrap items-center justify-between gap-2 rounded-card bg-ai-tint px-4 py-3"
				>
					{@render pin(3, 'absolute -top-[9px] -left-[9px]')}
					<span class="text-[13px] font-bold text-ink">How answers were given</span>
					<span class="text-caption font-semibold text-ai-text">Mostly typed · advisory</span>
				</div>
			</div>

			<ol class="flex flex-col gap-6">
				{#each notes as note, index (note.title)}
					<li class="flex gap-4">
						{@render pin(index + 1, 'mt-0.5')}
						<div class="flex flex-col gap-1">
							<h3 class="text-subheading font-bold text-ink">{note.title}</h3>
							<p class="text-base text-body">{note.text}</p>
						</div>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- 4. How it's built -->
	<section id="built" aria-labelledby="built-title" class="{section} scroll-mt-4 pt-0 md:pt-0">
		<h2 id="built-title" class={h2}>How it's built</h2>
		<p class="mt-4 max-w-[720px] text-[17px] text-body">
			Each interview runs as a graph of small steps. This is one run, paused while the scorer
			retries after a failed evidence check.
		</p>
		<div class="mt-8 rounded-panel bg-card p-4 shadow-card sm:p-4" aria-hidden="true">
			<GraphExcerpt />
		</div>
		<ul class="mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
			{#each parts as part (part.title)}
				<li class="flex flex-col gap-2 border-t-2 border-ink pt-4">
					<h3 class="text-[20px] font-extrabold text-ink">{part.title}</h3>
					<p class="text-base text-body">{part.text}</p>
				</li>
			{/each}
		</ul>
		<div
			class="mt-10 flex flex-col gap-2 rounded-input border border-brand-strong bg-card p-5 md:flex-row md:items-baseline md:gap-6"
		>
			<h3 class="shrink-0 text-[20px] font-extrabold text-ink">Human gate.</h3>
			<p class="text-base text-body">
				The last step is yours. The AI never shortlists or rejects, never emails an applicant, and
				hands you any criterion it can't back with a quote.
			</p>
		</div>
	</section>

	<!-- 5. The code -->
	<section aria-labelledby="code-title" class="{section} pt-0 md:pt-0">
		<h2 id="code-title" class={h2}>The code</h2>
		<ul class="mt-8 grid gap-4 md:grid-cols-2">
			{#each repos as repo (repo.name)}
				<li>
					<a
						href="https://github.com/{repo.name}"
						target="_blank"
						rel="noopener noreferrer"
						class="flex items-center gap-4 rounded-input border border-line bg-card px-5 py-[18px] outline-hidden transition-shadow hover:shadow-card focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
					>
						<span
							class="flex size-10 shrink-0 items-center justify-center rounded-card bg-subtle text-ink"
						>
							<Code size={20} aria-hidden="true" />
						</span>
						<span class="flex min-w-0 flex-1 flex-col gap-0.5">
							<span class="font-mono text-[15px] break-all text-ink">{repo.name}</span>
							<span class="text-body-sm text-muted">{repo.text}</span>
						</span>
						<ExternalLink size={18} class="shrink-0 text-brand-strong" aria-hidden="true" />
						<span class="sr-only">(opens in a new tab)</span>
					</a>
				</li>
			{/each}
		</ul>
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

<footer class="border-t border-line bg-canvas">
	<div class="{wrap} flex flex-wrap items-center justify-between gap-2 py-5">
		<p class="text-body-sm text-muted">
			<span class="font-bold text-ink">Talent Scout</span> · An AI first-interview demo
		</p>
		<a
			href="https://github.com/aangwijaya"
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-body-sm font-semibold text-brand-strong outline-hidden hover:bg-wash focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
			>GitHub</a
		>
	</div>
</footer>
