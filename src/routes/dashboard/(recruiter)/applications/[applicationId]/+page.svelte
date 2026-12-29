<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Clock from '@lucide/svelte/icons/clock';
	import FileText from '@lucide/svelte/icons/file-text';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import Link from '@lucide/svelte/icons/link';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AuthenticityCard from '$lib/components/AuthenticityCard.svelte';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import Dialog from '$lib/components/Dialog.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import ScoreCard from '$lib/components/ScoreCard.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import SpokenEnglishCard from '$lib/components/SpokenEnglishCard.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import Transcript from '$lib/components/Transcript.svelte';
	import { autoRefresh } from '$lib/components/auto-refresh.svelte';
	import { fluencyState } from '$lib/components/voice-review';
	import { formatJobDate, formatScore } from '$lib/components/format';
	import { followHashLink, scrollToElement } from '$lib/scroll';
	import {
		answerNumbers,
		canDecide,
		canGetInvite,
		firstName,
		formatCost,
		isLive,
		relativeTime,
		scoreCalculation,
		sessionFacts
	} from '$lib/components/review';
	import type { DecisionValue, Evidence } from '$lib/server/api/types';
	import type { PageProps } from './$types';

	const NOTE_MAX = 1000;
	const LINK =
		'inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 text-[15px] font-semibold text-swiss-ink underline-offset-4 hover:underline';
	const TAB_PANEL = 'min-w-0 lg:col-start-2';

	const DECISION_ERRORS = {
		invalid_state:
			'This application is not ready for a decision yet. Reload to see its current status.',
		invalid: 'Choose shortlist or reject, and keep the note to 1000 characters or fewer.',
		network: "Couldn't save the decision. Your note is still here, so you can try again."
	};

	let { data, form }: PageProps = $props();

	const detail = $derived(data.detail);
	const application = $derived(detail.application);
	const name = $derived(firstName(application.name));
	const status = $derived(form?.status ?? application.status);
	const decision = $derived(form?.decision ?? detail.decision);
	const invite = $derived(form?.invite);
	const graphRun = $derived(detail.graph_run);
	const now = Date.now();

	const scored = $derived(canDecide(status));
	const scoreByKey = $derived(new Map(detail.scores.map((score) => [score.rubric_key, score])));
	const unrated = $derived(
		detail.job.rubric.filter(({ key }) => scoreByKey.get(key)?.status !== 'valid')
	);
	const calculation = $derived(
		scoreCalculation(detail.job.rubric, detail.scores, application.overall_score)
	);
	const numbers = $derived(answerNumbers(detail.messages));
	const fluencyCard = $derived(fluencyState(detail));
	// A new invite starts a new session, so the last one's facts no longer describe it.
	const session = $derived(invite ? null : sessionFacts(detail.session));

	const jobHref = $derived(
		resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: detail.job.id })
	);
	const runHref = $derived(
		graphRun ? resolve('/dashboard/(recruiter)/runs/[runId]', { runId: graphRun.id }) : null
	);
	const cvHref = $derived(
		resolve('/dashboard/(recruiter)/applications/[applicationId]/cv', {
			applicationId: application.id
		})
	);
	const selfHref = $derived(
		resolve('/dashboard/(recruiter)/applications/[applicationId]', {
			applicationId: application.id
		})
	);
	// Root-relative on purpose: `resolve` is page-relative during SSR, and Svelte resets an `<audio>`
	// src that differs after hydration, which aborts the first Play.
	const audioSrc = (messageId: string) =>
		`/dashboard/applications/${encodeURIComponent(application.id)}/messages/${encodeURIComponent(messageId)}/audio`;

	let choice = $state<DecisionValue | null>(null);
	let dialog = $state<ReturnType<typeof Dialog>>();
	let note = $state('');
	let decideError = $state<keyof typeof DECISION_ERRORS | null>(null);
	let deciding = $state(false);
	let inviting = $state(false);
	let selectedTab = $state<'transcript' | 'scores' | 'insights'>('transcript');
	let pointed = $state<{ messageId: string; quote: string; quoteId: string } | null>(null);

	// There are no insights while the scoring runs.
	const tab = $derived(!scored && selectedTab === 'insights' ? 'scores' : selectedTab);

	autoRefresh({
		status: () => status,
		paused: () => choice !== null || deciding || inviting,
		refresh: () => invalidate('app:application')
	});

	/** At most one notice under the header: errors first, then the newest result, then the state. */
	const notice = $derived.by(() => {
		if (form?.decisionError) return 'decisionError' as const;
		if (form?.inviteError) return 'inviteError' as const;
		if (invite) return 'invite' as const;
		if (decision && scored) return 'decision' as const;
		if (status === 'failed') return 'failed' as const;
		if (isLive(status)) return 'live' as const;
		return null;
	});

	async function openDecision(value: DecisionValue, from: EventTarget | null) {
		choice = value;
		note = '';
		decideError = null;
		await tick();
		dialog?.open(from);
	}

	async function decisionClosed() {
		choice = null;
		await tick();
		// After a decision the Shortlist/Reject buttons are gone; "Change to …" takes their place.
		if (document.activeElement === document.body) {
			document.getElementById('decision-change')?.focus();
		}
	}

	const submitDecision: SubmitFunction = () => {
		deciding = true;
		decideError = null;
		return async ({ result, update }) => {
			// Both would replace what the page shows, so they are told in the dialog, next to the note.
			if (result.type === 'failure') {
				decideError = result.data?.decisionError === 'invalid_state' ? 'invalid_state' : 'invalid';
			} else if (result.type === 'error') {
				decideError = 'network';
			} else {
				await update({ reset: false });
				dialog?.close();
			}
			deciding = false;
		};
	};

	async function reload() {
		await invalidate('app:application');
		dialog?.close();
	}

	const submitInvite: SubmitFunction = () => {
		inviting = true;
		return async ({ update }) => {
			inviting = false;
			await update({ reset: false });
		};
	};

	async function jump({ message_id: messageId, quote }: Evidence, quoteId: string) {
		selectedTab = 'transcript';
		pointed = { messageId, quote, quoteId };
		await tick();
		const target = document.getElementById(messageId);
		if (target) scrollToElement(target, { block: 'center', focus: true });
	}

	async function backToScore() {
		const link = pointed && document.getElementById(pointed.quoteId);
		selectedTab = 'scores';
		pointed = null;
		const row = link?.closest('details');
		if (row) row.open = true;
		await tick();
		if (link) scrollToElement(link, { block: 'center', focus: true });
	}

	async function seeWhy(event: MouseEvent) {
		event.preventDefault();
		selectedTab = 'scores';
		const row = document.getElementById(`criterion-${unrated[0].key}`);
		if (!(row instanceof HTMLDetailsElement)) return;
		row.open = true;
		await tick();
		scrollToElement(row, { block: 'center', focus: row.querySelector('summary') });
	}

	function toSection(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
		const section = document.querySelector(event.currentTarget.hash);
		const row = section?.querySelector('details');
		// "Scores" keeps its rows as they are; an insight is one row, opened to show it.
		if (row && section?.id !== 'scores') row.open = true;
		followHashLink(event, { focus: true });
	}

	const tabs = $derived([
		{
			value: 'transcript' as const,
			label: 'Transcript',
			id: 'tab-transcript',
			controls: 'panel-transcript'
		},
		{ value: 'scores' as const, label: 'Scores', id: 'tab-scores', controls: 'panel-scores' },
		...(scored
			? [
					{
						value: 'insights' as const,
						label: 'Insights',
						id: 'tab-insights',
						controls: 'panel-insights'
					}
				]
			: [])
	]);
</script>

<svelte:head><title>{application.name} · Talent Scout</title></svelte:head>

{#snippet transcript()}
	{#key application.id}
		<Transcript
			messages={detail.messages}
			topics={detail.topics}
			scores={detail.scores}
			applicantName={application.name}
			{pointed}
			onback={backToScore}
			{audioSrc}
		/>
	{/key}
{/snippet}

<div class="review flex flex-col gap-3 max-lg:-mt-4 lg:gap-5">
	<header class="lg:border-b lg:border-swiss-line lg:pb-2">
		<nav aria-label="Breadcrumb" class="mb-2 flex flex-wrap items-center gap-x-1 text-[15px]">
			<a
				href={resolve('/dashboard/(recruiter)/jobs')}
				class="inline-flex min-h-11 min-w-11 items-center font-semibold hover:underline">Jobs</a
			>
			<ChevronRight size={15} aria-hidden="true" class="shrink-0 text-swiss-muted" />
			<a
				href={jobHref}
				class="inline-flex min-h-11 min-w-11 items-center font-semibold hover:underline"
				>{detail.job.title}</a
			>
			<ChevronRight size={15} aria-hidden="true" class="shrink-0 text-swiss-muted max-sm:hidden" />
			<span aria-current="page" class="text-swiss-muted max-sm:hidden">Application review</span>
		</nav>

		<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
				<h1
					class="min-w-0 text-[32px] leading-[1.08] font-extrabold tracking-[-0.04em] lg:text-[clamp(36px,3vw,48px)]"
				>
					{application.name}
				</h1>
				<StatusBadge {status} />
			</div>
			{#if scored && !decision}
				<div class="job-actions">
					<Button
						variant="destructive"
						class="max-lg:flex-1"
						onclick={(event: MouseEvent) => openDecision('reject', event.currentTarget)}
					>
						Reject
					</Button>
					<Button
						variant="primary"
						class="max-lg:flex-1"
						onclick={(event: MouseEvent) => openDecision('shortlist', event.currentTarget)}
					>
						<Check size={16} aria-hidden="true" /> Shortlist
					</Button>
				</div>
			{/if}
		</div>

		<p class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px] font-bold text-swiss-ink">
			<span class="font-normal text-swiss-muted">{application.email}</span>
			<span>
				<span class="font-normal text-swiss-muted">Applied</span>
				{formatJobDate(application.created_at)}
			</span>
			{#if session}
				<span>
					<span class="font-normal text-swiss-muted">Session</span>
					{session.status}
				</span>
				<span>{session.questions}</span>
				<span>{session.minutes ?? 'Duration unavailable'}</span>
			{:else if !invite}
				<span class="font-normal text-swiss-muted">Session details unavailable</span>
			{/if}
			<span>
				<span class="font-normal text-swiss-muted">Cost</span>
				{graphRun ? formatCost(graphRun.cost_usd) : 'Unavailable'}
			</span>
		</p>

		<div class="mt-1 flex flex-wrap items-center gap-x-6">
			<a href={cvHref} target="_blank" rel="noopener" class={LINK}>
				<FileText size={18} aria-hidden="true" class="text-swiss-stroke" /> Download CV (PDF)
			</a>
			{#if runHref}
				<a href="{runHref}?from={application.id}" class={LINK}>
					<GitBranch size={18} aria-hidden="true" class="text-swiss-stroke" /> Graph run
				</a>
			{/if}
			{#if canGetInvite(status, detail.session?.status ?? null)}
				<form method="POST" action="?/invite" use:enhance={submitInvite}>
					<button type="submit" class={LINK} disabled={inviting}>
						<Link size={18} aria-hidden="true" class="text-swiss-stroke" />
						{inviting ? 'Getting a link…' : 'Get invite link'}
					</button>
				</form>
			{/if}
			{#if scored}
				<nav aria-label="On this page" class="flex gap-x-6 max-lg:hidden lg:ml-auto">
					<a href="#scores" onclick={toSection} class={LINK}>Scores</a>
					<a href="#authenticity" onclick={toSection} class={LINK}>Answer authenticity</a>
					{#if fluencyCard}
						<a href="#spoken-english" onclick={toSection} class={LINK}>Spoken English</a>
					{/if}
				</nav>
			{/if}
		</div>
	</header>

	{#if notice === 'decisionError'}
		{@const invalidState = form?.decisionError === 'invalid_state'}
		<Notice
			variant="danger"
			action={invalidState ? { label: 'Reload', href: selfHref } : undefined}
		>
			<p class="font-semibold">Couldn't save the decision</p>
			<p>{DECISION_ERRORS[invalidState ? 'invalid_state' : 'invalid']}</p>
		</Notice>
	{:else if notice === 'inviteError'}
		<Notice variant="danger">
			<span class="font-semibold">Couldn't get a new invite link.</span>
			{form?.inviteError}
		</Notice>
	{:else if notice === 'invite' && invite}
		{#if invite.invite_url}
			<Notice variant="info">
				<p class="font-semibold">New invite link</p>
				<div class="mt-2 flex flex-wrap items-center gap-2">
					<p class="min-w-0 flex-1 basis-48 border border-swiss-line bg-swiss-card px-3 py-2">
						{invite.invite_url}
					</p>
					<CopyButton value={invite.invite_url} label="Copy" variant="secondary" />
				</div>
				<p class="mt-2 text-swiss-muted">
					Expires {formatJobDate(invite.expires_at)}. Any earlier link for {name} no longer works. Send
					this one yourself; it is shown only now.
				</p>
			</Notice>
		{:else}
			<Notice variant="success">
				<p class="font-semibold">New invite sent by email.</p>
				<p class="text-swiss-muted">
					It expires {formatJobDate(invite.expires_at)}. Any earlier link no longer works.
				</p>
			</Notice>
		{/if}
	{:else if notice === 'decision' && decision}
		{@const shortlisted = decision.value === 'shortlist'}
		<Notice
			variant={shortlisted ? 'success' : 'danger'}
			role="status"
			icon={shortlisted ? Check : X}
			action={{
				id: 'decision-change',
				style: 'secondary',
				label: shortlisted ? 'Change to reject' : 'Change to shortlist',
				onclick: () =>
					openDecision(
						shortlisted ? 'reject' : 'shortlist',
						document.getElementById('decision-change')
					)
			}}
		>
			<p class="font-semibold">
				{`${shortlisted ? 'Shortlisted' : 'Rejected'} ${relativeTime(decision.decided_at, now)}`}
			</p>
			<p class="whitespace-pre-line text-swiss-muted">
				{decision.note ? `“${decision.note}”` : 'No note.'}
			</p>
		</Notice>
	{:else if notice === 'failed'}
		<Notice
			variant="danger"
			action={runHref
				? { label: 'See where it failed', href: `${runHref}?from=${application.id}` }
				: undefined}
		>
			<p class="font-semibold">The screening could not finish</p>
			<p>
				{name}'s screening ended with a system error, so there are no scores. Get a new invite link
				to let {name} try again.
			</p>
		</Notice>
	{:else if notice === 'live'}
		<Notice variant="warning" icon={Clock}>Scoring is running. This page updates by itself.</Notice>
	{/if}

	{#if !scored && status !== 'scoring'}
		{#if detail.messages.length > 0}
			<div class="max-w-[820px]">{@render transcript()}</div>
		{:else if status === 'applied' || status === 'invited'}
			<div
				class="flex flex-col items-center gap-2 border border-swiss-line bg-swiss-card px-6 py-12 text-center"
			>
				<MessageCircle size={32} aria-hidden="true" class="text-swiss-stroke" />
				<h2 class="text-[24px] leading-tight font-extrabold tracking-[-0.04em] text-swiss-ink">
					The screening hasn't started
				</h2>
				<p class="text-[15px] text-swiss-muted">
					The transcript and scores appear here after {name} finishes.
				</p>
			</div>
		{/if}
	{:else}
		<div class="review-columns">
			{#if scored}
				<section aria-labelledby="overall-heading" class="min-w-0 lg:col-start-2 lg:row-start-1">
					<div
						class="flex items-center justify-between gap-4 bg-swiss-ink px-4 py-3.5 text-swiss-card lg:px-[22px] lg:py-[19px]"
					>
						<div class="min-w-0">
							<h2 id="overall-heading" class="text-subheading font-bold text-swiss-highlight">
								Overall score
							</h2>
							<p class="mt-0.5 text-body-sm">
								{unrated.length > 0
									? `${detail.job.rubric.length - unrated.length} of ${detail.job.rubric.length} scored`
									: `${detail.job.rubric.length} criteria · Weighted`}
							</p>
						</div>
						{#if application.overall_score === null}
							<p class="text-body-sm font-semibold">Unavailable</p>
						{:else}
							<p class="flex shrink-0 items-baseline gap-1.5">
								<span
									class="text-[32px] leading-none font-extrabold tracking-[-0.04em] tabular-nums min-[360px]:text-[36px] lg:text-[46px]"
								>
									{formatScore(application.overall_score)}
								</span>
								<span class="text-body-sm">/ 5</span>
							</p>
						{/if}
					</div>
					{#if unrated.length > 0}
						<a
							href="#criterion-{unrated[0].key}"
							onclick={seeWhy}
							class="flex min-h-[46px] items-center justify-between gap-3 bg-swiss-highlight px-4 py-2 text-[15px] text-swiss-ink lg:px-[22px]"
						>
							<span class="min-w-0">
								{unrated.length === 1
									? `${unrated[0].label} excluded`
									: `${unrated.length} criteria excluded`}
							</span>
							<span class="inline-flex shrink-0 items-center gap-1 font-bold underline">
								See why<ChevronRight size={16} aria-hidden="true" />
							</span>
						</a>
					{/if}
				</section>
			{/if}

			<SegmentedControl
				mode="tabs"
				tickets="colored"
				label="Review sections"
				options={tabs}
				value={tab}
				onchange={(value) => (selectedTab = value)}
				class="sticky top-0 z-[5] mt-3 mb-4 bg-swiss-canvas lg:hidden [&>button]:flex-1 [&>button]:text-[15px]"
			/>

			<div
				role="tabpanel"
				id="panel-transcript"
				aria-labelledby="tab-transcript"
				class={[
					'min-w-0 lg:col-start-1 lg:row-span-3 lg:row-start-1',
					tab !== 'transcript' && 'max-lg:hidden'
				]}
			>
				{@render transcript()}
			</div>

			<div
				role="tabpanel"
				id="panel-scores"
				aria-labelledby="tab-scores"
				class={[TAB_PANEL, 'lg:row-start-2', tab !== 'scores' && 'max-lg:hidden']}
			>
				{#if scored}
					<section id="scores" aria-labelledby="scores-heading" class="review-paper">
						<h2 id="scores-heading">Interview scores</h2>
						{#each detail.job.rubric as criterion, index (criterion.key)}
							<ScoreCard
								{criterion}
								score={scoreByKey.get(criterion.key)}
								open={index === 0}
								answerNumbers={numbers}
								onjump={jump}
							/>
						{/each}
						{#if calculation}
							<details>
								<summary>
									<span class="min-w-0 flex-1">How the score is calculated</span>
									<ChevronDown size={18} aria-hidden="true" class="shrink-0" />
								</summary>
								<div class="review-body">
									<p>Each score is multiplied by its weight, then divided by the total weight.</p>
									<p class="font-bold tabular-nums">{calculation.formula}</p>
									{#if calculation.excluded.length > 0}
										<p>
											{`Left out, because the scorer couldn’t rate it: ${calculation.excluded.join(', ')}.`}
										</p>
									{/if}
								</div>
							</details>
						{/if}
					</section>
				{:else}
					<div aria-busy="true" aria-label="Scores loading" class="review-paper pt-4">
						{#each [1, 2, 3] as row (row)}
							<div class="flex items-center justify-between gap-6 py-5">
								<span class="h-4 w-1/2 bg-swiss-line motion-safe:animate-pulse"></span>
								<span class="h-4 w-12 bg-swiss-line motion-safe:animate-pulse"></span>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			{#if scored}
				<div
					role="tabpanel"
					id="panel-insights"
					aria-labelledby="tab-insights"
					class={[TAB_PANEL, 'lg:row-start-3', tab !== 'insights' && 'max-lg:hidden']}
				>
					<div class="review-paper lg:mt-5">
						<h2 class="mb-1!">Interview insights</h2>
						<p class="mb-3 text-body-sm text-swiss-muted">Advisory only · No impact on the score</p>
						<AuthenticityCard authenticity={detail.authenticity} messages={detail.messages} />
						{#if fluencyCard}
							<SpokenEnglishCard fluency={detail.fluency ?? null} />
						{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}

	{#if choice}
		{@const shortlist = choice === 'shortlist'}
		<Dialog
			bind:this={dialog}
			title="{shortlist ? 'Shortlist' : 'Reject'} {name}?"
			onclose={decisionClosed}
		>
			<form
				method="POST"
				action="?/decide"
				use:enhance={submitDecision}
				class="flex flex-col gap-4"
			>
				<input type="hidden" name="decision" value={choice} />
				<div class="flex flex-col gap-1.5">
					<label for="decision-note" class="text-[15px] font-semibold text-swiss-ink">
						Note (optional, shown to your team only)
					</label>
					<textarea
						id="decision-note"
						name="note"
						rows="4"
						maxlength={NOTE_MAX}
						bind:value={note}
						data-autofocus
						aria-describedby="decision-note-count"
						class="rounded-sm border border-swiss-line-strong bg-swiss-card px-3 py-2.5 text-base text-swiss-ink"
					></textarea>
					<p id="decision-note-count" class="self-end text-body-sm text-swiss-muted tabular-nums">
						{note.length} / {NOTE_MAX}
					</p>
				</div>
				{#if decideError}
					<div
						role="alert"
						class="border border-swiss-danger p-3 text-[15px] text-swiss-danger-text"
					>
						<p>{DECISION_ERRORS[decideError]}</p>
						{#if decideError === 'invalid_state'}
							<Button variant="secondary" class="mt-2" onclick={reload}>Reload</Button>
						{/if}
					</div>
				{/if}
				<div class="flex flex-wrap gap-3">
					<Button
						type="submit"
						class="flex-1"
						variant={shortlist ? 'primary' : 'destructive'}
						loading={deciding}
					>
						{shortlist ? 'Confirm shortlist' : 'Confirm reject'}
					</Button>
					<Button variant="secondary" class="flex-1" onclick={() => dialog?.close()}>Cancel</Button>
				</div>
			</form>
		</Dialog>
	{/if}
</div>
