<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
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
	import Notice from '$lib/components/Notice.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ScoreCard from '$lib/components/ScoreCard.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import SpokenEnglishCard from '$lib/components/SpokenEnglishCard.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import Transcript from '$lib/components/Transcript.svelte';
	import { autoRefresh } from '$lib/components/auto-refresh.svelte';
	import { fluencyState } from '$lib/components/voice-review';
	import { formatDate, formatScore } from '$lib/components/format';
	import {
		canDecide,
		canGetInvite,
		firstName,
		formatCost,
		isLive,
		manualReviewNotice,
		relativeTime,
		reviewCount,
		sessionMeta
	} from '$lib/components/review';
	import type { DecisionValue } from '$lib/server/api/types';
	import type { PageProps } from './$types';

	const NOTE_MAX = 1000;
	const HIGHLIGHT_MS = 2000;
	const LINK =
		'inline-flex min-h-9 items-center gap-1.5 rounded-sm text-body-sm font-semibold text-brand-strong hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden touch:min-h-11';

	let { data, form }: PageProps = $props();

	const detail = $derived(data.detail);
	const application = $derived(detail.application);
	const name = $derived(firstName(application.name));
	const status = $derived(form?.status ?? application.status);
	const decision = $derived(form?.decision ?? detail.decision);
	const invite = $derived(form?.invite);
	const graphRun = $derived(detail.graph_run);
	const now = Date.now();

	const scoreByKey = $derived(new Map(detail.scores.map((score) => [score.rubric_key, score])));
	const manualLabels = $derived(
		canDecide(status)
			? detail.job.rubric
					.filter(({ key }) => scoreByKey.get(key)?.status !== 'valid')
					.map(({ label }) => label)
			: []
	);
	const manualNotice = $derived(manualReviewNotice(manualLabels));
	const showScores = $derived(canDecide(status) || status === 'scoring');
	const hasTranscript = $derived(detail.messages.length > 0);
	const sessionLine = $derived(sessionMeta(detail.session));

	const runHref = $derived(
		graphRun ? resolve('/dashboard/(recruiter)/runs/[runId]', { runId: graphRun.id }) : null
	);
	const cvHref = $derived(
		resolve('/dashboard/(recruiter)/applications/[applicationId]/cv', {
			applicationId: application.id
		})
	);
	// Root-relative on purpose: `resolve` is page-relative during SSR, and Svelte resets an `<audio>`
	// src that differs after hydration, which aborts the first Play.
	const audioSrc = (messageId: string) =>
		`/dashboard/applications/${encodeURIComponent(application.id)}/messages/${encodeURIComponent(messageId)}/audio`;
	const fluencyCard = $derived(fluencyState(detail));
	const selfHref = $derived(
		resolve('/dashboard/(recruiter)/applications/[applicationId]', {
			applicationId: application.id
		})
	);

	let panel = $state<DecisionValue | null>(null);
	let note = $state('');
	let deciding = $state(false);
	let inviting = $state(false);
	let tab = $state<'transcript' | 'scores'>('transcript');
	let highlighted = $state<string | null>(null);
	let highlightTimer: ReturnType<typeof setTimeout> | undefined;

	autoRefresh({
		status: () => status,
		paused: () => panel !== null || deciding || inviting,
		refresh: () => invalidate('app:application')
	});

	/** At most one notice under the header: errors first, then the newest result, then the state. */
	const notice = $derived.by(() => {
		if (form?.decisionError) return 'decisionError' as const;
		if (form?.inviteError) return 'inviteError' as const;
		if (invite) return 'invite' as const;
		if (decision && canDecide(status)) return 'decision' as const;
		if (status === 'failed') return 'failed' as const;
		if (isLive(status)) return 'live' as const;
		if (manualNotice) return 'manual' as const;
		return null;
	});

	// The Shortlist/Reject (or "Change to …") button that opened the panel; focus goes back there.
	let opener: HTMLElement | null = null;

	async function openPanel(value: DecisionValue) {
		opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		panel = value;
		note = '';
		await tick();
		document.getElementById('decision-note')?.focus();
	}

	async function closePanel() {
		panel = null;
		await tick();
		// After a decision the Shortlist/Reject buttons are gone; "Change to …" takes their place.
		const target = opener?.isConnected ? opener : document.getElementById('decision-change');
		target?.focus();
		opener = null;
	}

	const submitDecision: SubmitFunction = () => {
		deciding = true;
		return async ({ result, update }) => {
			deciding = false;
			await update({ reset: false });
			if (result.type === 'success') await closePanel();
		};
	};

	const submitInvite: SubmitFunction = () => {
		inviting = true;
		return async ({ update }) => {
			inviting = false;
			await update({ reset: false });
		};
	};

	async function jump(messageId: string) {
		tab = 'transcript';
		await tick();
		const target = document.getElementById(messageId);
		if (!target) return;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
		target.focus({ preventScroll: true });
		highlighted = messageId;
		clearTimeout(highlightTimer);
		highlightTimer = setTimeout(() => (highlighted = null), HIGHLIGHT_MS);
	}

	const tabs = $derived([
		{
			value: 'transcript' as const,
			label: 'Transcript',
			id: 'tab-transcript',
			controls: 'panel-transcript'
		},
		{
			value: 'scores' as const,
			label: 'Scores',
			id: 'tab-scores',
			controls: 'panel-scores',
			note: reviewCount(manualLabels.length) ? `· ${reviewCount(manualLabels.length)}` : undefined
		}
	]);
</script>

<svelte:head><title>{application.name} · Talent Scout</title></svelte:head>

<div class="flex flex-col gap-6">
	<PageHeader
		title={application.name}
		crumbs={[
			{ label: 'Jobs', href: resolve('/dashboard/(recruiter)/jobs') },
			{
				label: detail.job.title,
				href: resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: detail.job.id })
			},
			{ label: application.name, hideOnPhone: true }
		]}
	>
		{#snippet badges()}<StatusBadge {status} />{/snippet}
		{#snippet details()}
			<p class="mt-1 flex flex-wrap gap-x-1.5 gap-y-1 text-body-sm text-muted">
				<span class="[overflow-wrap:anywhere]">{application.email}</span>
				<span aria-hidden="true">·</span>
				<span>Applied {formatDate(application.created_at)}</span>
				{#if sessionLine}<span aria-hidden="true">·</span><span>{sessionLine}</span>{/if}
				{#if graphRun}
					<span aria-hidden="true">·</span>
					<span>Cost <span class="font-mono text-ink">{formatCost(graphRun.cost_usd)}</span></span>
				{/if}
			</p>
			<div class="mt-1 flex flex-wrap items-center gap-x-5">
				<a href={cvHref} target="_blank" rel="noopener" class={LINK}>
					<FileText size={16} aria-hidden="true" /> CV (PDF)
				</a>
				{#if runHref}
					<a href="{runHref}?from={application.id}" class={LINK}>
						<GitBranch size={16} aria-hidden="true" /> Graph run
					</a>
				{/if}
				{#if canGetInvite(status, detail.session?.status ?? null)}
					<form method="POST" action="?/invite" use:enhance={submitInvite}>
						<button type="submit" class={[LINK, 'cursor-pointer']} disabled={inviting}>
							<Link size={16} aria-hidden="true" />
							{inviting ? 'Getting a link…' : 'Get invite link'}
						</button>
					</form>
				{/if}
			</div>
		{/snippet}
		{#snippet actions()}
			{#if canDecide(status) && !decision}
				<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
					<Button variant="destructive" onclick={() => openPanel('reject')}>
						<X size={16} aria-hidden="true" /> Reject
					</Button>
					<Button variant="primary" onclick={() => openPanel('shortlist')}>
						<Check size={16} aria-hidden="true" /> Shortlist
					</Button>
				</div>
			{/if}
		{/snippet}
	</PageHeader>

	{#if panel}
		{@const shortlist = panel === 'shortlist'}
		<form
			method="POST"
			action="?/decide"
			use:enhance={submitDecision}
			class={[
				'flex flex-col gap-3 rounded-panel border bg-card p-4',
				shortlist ? 'border-brand-strong' : 'border-danger'
			]}
		>
			<h2 class="text-base font-bold text-ink">{shortlist ? 'Shortlist' : 'Reject'} {name}?</h2>
			<input type="hidden" name="decision" value={panel} />
			<div class="flex flex-col gap-1">
				<label for="decision-note" class="text-body-sm font-medium text-body">
					Note (optional, shown to your team only)
				</label>
				<textarea
					id="decision-note"
					name="note"
					rows="3"
					maxlength={NOTE_MAX}
					bind:value={note}
					aria-describedby="decision-note-count"
					class="rounded-input border border-line-strong bg-card px-3 py-3 text-body outline-hidden placeholder:text-helper focus-visible:ring-2 focus-visible:ring-focus"
				></textarea>
				<p id="decision-note-count" class="self-end font-mono text-caption text-helper">
					{note.length} / {NOTE_MAX}
				</p>
			</div>
			<div class="flex flex-col gap-2 sm:flex-row">
				<Button
					type="submit"
					class="max-sm:h-12 max-sm:w-full"
					variant={shortlist ? 'primary' : 'destructive'}
					loading={deciding}
				>
					{shortlist ? 'Confirm shortlist' : 'Confirm reject'}
				</Button>
				<Button variant="ghost" class="max-sm:w-full" onclick={closePanel}>Cancel</Button>
			</div>
		</form>
	{/if}

	{#if notice === 'decisionError'}
		<Notice
			variant="danger"
			action={form?.decisionError === 'invalid_state'
				? { label: 'Reload', href: selfHref }
				: undefined}
		>
			<p class="font-semibold">Couldn't save the decision</p>
			<p>
				{form?.decisionError === 'invalid_state'
					? 'This application is not ready for a decision yet. Reload to see its current status.'
					: 'Choose shortlist or reject, and keep the note to 1000 characters or fewer.'}
			</p>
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
					<p
						class="min-w-0 flex-1 rounded-card border border-line bg-card px-3 py-2 font-mono text-caption [overflow-wrap:anywhere] text-body"
					>
						{invite.invite_url}
					</p>
					<CopyButton value={invite.invite_url} label="Copy" size="sm" />
				</div>
				<p class="mt-2 text-muted">
					Expires {formatDate(invite.expires_at)}. Any earlier link for {name} no longer works. Send this
					one yourself; it is shown only now.
				</p>
			</Notice>
		{:else}
			<Notice variant="success">
				<p class="font-semibold">New invite sent by email.</p>
				<p class="text-muted">
					It expires {formatDate(invite.expires_at)}. Any earlier link no longer works.
				</p>
			</Notice>
		{/if}
	{:else if notice === 'decision' && decision}
		{@const shortlisted = decision.value === 'shortlist'}
		<Notice
			variant={shortlisted ? 'success' : 'danger'}
			icon={shortlisted ? Check : X}
			action={{
				id: 'decision-change',
				label: shortlisted ? 'Change to reject' : 'Change to shortlist',
				onclick: () => openPanel(shortlisted ? 'reject' : 'shortlist')
			}}
		>
			<p class="font-semibold">
				{`${shortlisted ? 'Shortlisted' : 'Rejected'} ${relativeTime(decision.decided_at, now)}`}
			</p>
			<p class="text-muted">{decision.note ? `“${decision.note}”` : 'No note.'}</p>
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
	{:else if notice === 'manual' && manualNotice}
		<Notice variant="warning">
			<span class="font-semibold">{manualNotice.lead}</span>
			{manualNotice.detail}
		</Notice>
	{/if}

	{#if !showScores}
		{#if hasTranscript}
			<Transcript
				messages={detail.messages}
				topics={detail.topics}
				scores={detail.scores}
				applicantName={application.name}
				{highlighted}
				{audioSrc}
			/>
		{:else if status === 'applied' || status === 'invited'}
			<div
				class="flex flex-col items-center gap-2 rounded-panel border border-dashed border-line px-6 py-12 text-center"
			>
				<MessageCircle size={32} aria-hidden="true" class="text-helper" />
				<h2 class="text-subheading font-medium text-ink">The screening hasn't started</h2>
				<p class="text-body-sm text-muted">
					The transcript and scores appear here after {name} finishes.
				</p>
			</div>
		{/if}
	{:else}
		<SegmentedControl
			mode="tabs"
			label="Review sections"
			options={tabs}
			bind:value={tab}
			class="flex w-full lg:hidden [&>button]:flex-1"
		/>

		<div class="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-7">
			<div
				role="tabpanel"
				id="panel-transcript"
				aria-labelledby="tab-transcript"
				class={['min-w-0', tab !== 'transcript' && 'max-lg:hidden']}
			>
				<Transcript
					messages={detail.messages}
					topics={detail.topics}
					scores={detail.scores}
					applicantName={application.name}
					{highlighted}
					{audioSrc}
				/>
			</div>

			<div
				role="tabpanel"
				id="panel-scores"
				aria-labelledby="tab-scores"
				class={[
					'flex min-w-0 flex-col gap-4 lg:sticky lg:top-4',
					tab !== 'scores' && 'max-lg:hidden'
				]}
			>
				{#if status === 'scoring'}
					<div aria-busy="true" aria-label="Scores loading" class="flex flex-col gap-4">
						{#each [1, 2] as skeleton (skeleton)}
							<div class="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
								<div class="h-5 w-1/2 rounded-full bg-subtle motion-safe:animate-pulse"></div>
								<div class="h-1.5 rounded-full bg-subtle motion-safe:animate-pulse"></div>
								<div class="h-12 rounded-card bg-subtle motion-safe:animate-pulse"></div>
							</div>
						{/each}
					</div>
				{:else}
					<section
						class="flex flex-wrap items-start justify-between gap-3 rounded-panel border border-line bg-card p-4 shadow-card"
						aria-labelledby="overall-heading"
					>
						<div>
							<h2 id="overall-heading" class="text-body-sm font-semibold text-muted">
								Overall score
							</h2>
							<p class="mt-1 flex items-baseline gap-2">
								<span class="font-mono text-heading leading-none text-ink">
									{formatScore(application.overall_score) ?? '—'}
								</span>
								{#if application.overall_score !== null}
									<span class="text-body-sm text-muted">/ 5, weighted</span>
								{/if}
							</p>
						</div>
						{#if manualLabels.length > 0}
							<StatusBadge
								status="needs_manual"
								label="{manualLabels.length} {manualLabels.length === 1
									? 'needs'
									: 'need'} your review"
							/>
						{/if}
					</section>
					<AuthenticityCard authenticity={detail.authenticity} />
					{#if fluencyCard}
						<SpokenEnglishCard fluency={detail.fluency ?? null} />
					{/if}
					{#each detail.job.rubric as criterion (criterion.key)}
						<ScoreCard {criterion} score={scoreByKey.get(criterion.key)} onjump={jump} />
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</div>
