<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Clock from '@lucide/svelte/icons/clock';
	import Lock from '@lucide/svelte/icons/lock';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { tick, untrack } from 'svelte';
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Markdown from '$lib/markdown/Markdown.svelte';
	import type { JobStatus, RubricCriterion } from '$lib/server/api/types';
	import Button from './Button.svelte';
	import Dialog from './Dialog.svelte';
	import Notice from './Notice.svelte';
	import SegmentedControl from './SegmentedControl.svelte';
	import SpokenEnglishHint from './SpokenEnglishHint.svelte';
	import {
		DESCRIPTION_MAX,
		LIMIT_MESSAGE,
		RUBRIC_MAX,
		RUBRIC_MIN,
		applySuggestion,
		charCount,
		fieldId,
		keyFromLabel,
		sessionsNote,
		spokenHint,
		remapRowErrors,
		suggestionToKeep,
		validateJob,
		type FieldErrors,
		type JobValues,
		type SuggestError,
		type SuggestResult
	} from './job-form';

	type Props = {
		mode: 'create' | 'edit';
		initial: JobValues;
		/** Edit only: the job has applications, so its rubric can't change. */
		locked?: boolean;
		applicantCount?: number;
		/** From the action's `fail()` when JavaScript is off. */
		errors?: FieldErrors;
		cancelHref: string;
		jobTitle?: string;
		atLimit?: boolean;
	};

	let {
		mode,
		initial,
		locked = false,
		applicantCount = 0,
		errors: serverErrors,
		jobTitle,
		atLimit = false,
		cancelHref
	}: Props = $props();

	const COPY = {
		details: 'Job details',
		title: 'Title',
		description: 'Description',
		write: 'Write',
		preview: 'Preview',
		markdownHint: 'Markdown: ## headings, - lists, **bold**',
		shownOnApply: 'Shown on the public apply page.',
		status: 'Status',
		statusHint: 'Closed jobs stay listed. New applications are refused; running interviews finish.',
		spoken: 'Spoken English interview',
		spokenDescription:
			'Applicants answer by voice in English. We transcribe each answer and note fluency for you to review; it never changes the score.',
		spokenLimits:
			'Up to 2 minutes per answer, 20 minutes per interview. Applicants can still answer in text.',
		rubric: 'Rubric',
		rubricHint:
			'3 to 6 criteria. The interviewer plans topics from them and the scorer rates each one.',
		suggest: 'Suggest with AI',
		suggesting: 'Suggesting…',
		suggestHint: 'Uses the title and description · shared limit of 10 an hour',
		suggestedTitle: 'Suggested by AI from your description.',
		suggestedBody:
			'Review and edit before you save. Suggesting again asks first, then replaces these criteria.',
		replace: 'Replace',
		keepMine: 'Keep mine',
		unavailable: "The suggestion didn't come through. Try again, or write the criteria yourself.",
		signedOut: 'Your session ended. Sign in again in a new tab, then try Suggest again.',
		signIn: 'Sign in (new tab)',
		label: 'Label',
		key: 'Key',
		criterionDescription: 'Description',
		weight: 'Weight',
		weightHint: 'How much this criterion counts in the overall score: Low ×1, Normal ×2, High ×3.',
		advanced: 'Advanced',
		keyHint: 'Made from the label. Change it only if another system reads this key.',
		add: 'Add criterion',
		cancel: 'Cancel',
		create: 'Create job',
		creating: 'Creating…',
		save: 'Save changes',
		saving: 'Saving…'
	};
	const replaceQuestion = (n: number) =>
		`Replace your ${n} ${n === 1 ? 'criterion' : 'criteria'} with a new suggestion? Your edits to them will be lost.`;
	const WEIGHTS = [
		{ value: 1, label: 'Low ×1' },
		{ value: 2, label: 'Normal ×2' },
		{ value: 3, label: 'High ×3' }
	];
	const STATUSES = [
		{ value: 'open' as const, label: 'Open' },
		{ value: 'closed' as const, label: 'Closed' }
	];
	const TABS = [
		{
			value: 'write' as const,
			label: COPY.write,
			id: 'description-tab-write',
			controls: 'description-panel-write'
		},
		{
			value: 'preview' as const,
			label: COPY.preview,
			id: 'description-tab-preview',
			controls: 'description-panel-preview'
		}
	];
	const lockedNote = (n: number) =>
		`Locked: ${n} ${n === 1 ? 'applicant was' : 'applicants were'} scored against these criteria. Title, description and status can still change.`;

	type Row = RubricCriterion & { uid: number; keyEdited: boolean };
	let nextUid = 0;
	const toRow = (criterion: RubricCriterion, keyEdited = true): Row => ({
		...criterion,
		uid: nextUid++,
		keyEdited
	});
	const blank = (): Row => toRow({ key: '', label: '', description: '', weight: 2 }, false);

	const start = untrack(() => initial);
	let title = $state(start.title);
	let description = $state(start.description);
	let status = $state<JobStatus>(start.status);
	let spoken = $state(start.spoken_english_required);
	let rows = $state<Row[]>(
		start.rubric.length > 0
			? start.rubric.map((c) => toRow(c))
			: Array.from({ length: RUBRIC_MIN }, blank)
	);
	let errors = $state<FieldErrors>(untrack(() => serverErrors ?? {}));
	let tab = $state<'write' | 'preview'>('write');
	let saving = $state(false);
	let suggesting = $state(false);
	/** Suggest was pressed over existing criteria: the inline question is showing. */
	let asking = $state(false);
	let suggested = $state(false);
	let suggestError = $state<SuggestError | null>(null);
	let lastSuggestion = $state<SuggestResult | null>(null);
	const aiReason = $derived(spokenHint(lastSuggestion, spoken));

	const rubric = (): RubricCriterion[] =>
		rows.map(({ key, label, description, weight }) => ({ key, label, description, weight }));
	const values = (): JobValues => ({
		title,
		description,
		status,
		spoken_english_required: spoken,
		rubric: rubric()
	});
	let originalValues = untrack(() => JSON.stringify(values()));
	const saveSummaryId = $props.id();
	let discardDialog: Dialog;

	let pendingDeparture: (() => void) | undefined;
	let leaving = false;
	/** The draft as it was when the session ended: it can't be saved, so leaving it asks nothing. */
	let signedOutDraft: string | null = null;

	beforeNavigate((navigation) => {
		const draft = JSON.stringify(values());
		// An edit after the session ended means the recruiter signed in again and kept writing.
		if (leaving || draft === originalValues || draft === signedOutDraft) return;
		const { to, type, cancel } = navigation;
		if (to?.url.searchParams.get('reason') === 'session_ended') return;
		cancel();
		if (type === 'leave' || !to) return;
		pendingDeparture =
			type === 'popstate'
				? () => history.go(navigation.delta)
				: () => {
						if (navigation.willUnload) location.assign(to.url);
						// eslint-disable-next-line svelte/no-navigation-without-resolve -- Kit resolved the intercepted URL
						else void goto(to.url).finally(() => (leaving = false));
					};
		discardDialog.open(type === 'link' ? navigation.event.target : document.activeElement);
	});

	function discardDraft() {
		leaving = true;
		discardDialog.close();
		pendingDeparture?.();
		pendingDeparture = undefined;
	}

	// Once the switch is on the hint has done its job, and turning it off again doesn't bring it back.
	function onSpokenChange(checked: boolean) {
		if (checked) lastSuggestion = null;
	}

	function turnOnSpoken() {
		spoken = true;
		lastSuggestion = null;
		// The hint and its button go away, so keep focus on the control that changed.
		document.getElementById(fieldId('spoken_english_required'))?.focus();
	}
	const descriptionLength = $derived(charCount(description));
	const hasCriteria = $derived(rows.some((r) => r.label || r.key || r.description));
	const rowError = (i: number) =>
		Object.keys(errors).some((field) => field.startsWith(`rubric[${i}].`));

	function setLabel(row: Row, label: string) {
		row.label = label;
		if (!row.keyEdited) row.key = keyFromLabel(label);
	}

	function add() {
		if (rows.length < RUBRIC_MAX) rows.push(blank());
	}

	function remove(i: number) {
		if (rows.length <= RUBRIC_MIN) return;
		rows.splice(i, 1);
		errors = remapRowErrors(errors, (j) => (j === i ? null : j > i ? j - 1 : j));
	}

	async function move(i: number, by: -1 | 1) {
		const to = i + by;
		if (to < 0 || to >= rows.length) return;
		const [row] = rows.splice(i, 1);
		rows.splice(to, 0, row);
		// Row errors are keyed by index: the two rows swap places, so their errors swap too.
		errors = remapRowErrors(errors, (j) => (j === i ? to : j === to ? i : j));
		await tick();
		// Keep focus on the same button of the moved row, or on its other one at an end.
		const ids = [`move-${row.uid}-${by}`, `move-${row.uid}-${-by}`];
		const target = ids
			.map((id) => document.getElementById(id) as HTMLButtonElement | null)
			.find((b) => b && !b.disabled);
		target?.focus();
	}

	const rowName = (row: Row, i: number) => row.label.trim() || `criterion ${i + 1}`;

	let sheetHeight = $state(0);
	let viewportHeight = $state(0);
	let actionsBar = $state<HTMLDivElement>();
	let actionsHeight = $state(0);

	function revealFocus() {
		const field = document.activeElement;
		if (
			!(field instanceof HTMLElement) ||
			!actionsBar ||
			actionsBar.contains(field) ||
			!field.closest('.job-editor')
		)
			return;
		if (getComputedStyle(actionsBar).position !== 'fixed') return;
		const { top, bottom } = field.getBoundingClientRect();
		// The error sits under its field, so both have to clear the bar.
		const error = document.getElementById(`${field.id}-error`)?.getBoundingClientRect();
		const hidden =
			Math.max(bottom, error?.bottom ?? 0) - (actionsBar.getBoundingClientRect().top - 8);
		if (hidden > 0) scrollBy({ top: Math.min(hidden, Math.max(0, top - 8)), behavior: 'instant' });
	}

	async function focusFirstError() {
		if (errors.description) tab = 'write';
		await tick();
		const target =
			document.querySelector<HTMLElement>('.job-editor [aria-invalid="true"]') ??
			document.getElementById('form-error') ??
			document.getElementById('rubric-error');
		target?.focus();
		target?.scrollIntoView({ block: 'center' });
		revealFocus();
	}

	async function suggest() {
		const check = validateJob(values(), { rubricLocked: true });
		const missing = Object.fromEntries(
			Object.entries(check).filter(([field]) => field === 'title' || field === 'description')
		);
		if (Object.keys(missing).length > 0) {
			errors = { ...errors, ...missing };
			await focusFirstError();
			return;
		}
		if (hasCriteria) {
			asking = true;
			return;
		}
		await fetchSuggestion();
	}

	function keepMine() {
		asking = false;
		document.getElementById('suggest-button')?.focus();
	}

	async function fetchSuggestion() {
		asking = false;
		suggesting = true;
		suggestError = null;
		try {
			const res = await fetch(resolve('/dashboard/(recruiter)/jobs/rubric-suggestion'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ title, description })
			});
			// `handle` answers a JSON 401 here instead of redirecting, so the unsaved form stays put.
			const result: SuggestResult =
				res.status === 401
					? { ok: false, status: 401, retry_after_seconds: null }
					: await res.json();
			const outcome = applySuggestion(rubric(), result);
			suggestError = outcome.error;
			signedOutDraft = outcome.error?.kind === 'signed_out' ? JSON.stringify(values()) : null;
			if (result.ok) {
				lastSuggestion = suggestionToKeep(result, spoken);
				rows = outcome.rubric.map((c) => toRow(c));
				suggested = true;
				errors = {};
			}
		} catch {
			suggestError = { kind: 'unavailable' };
		} finally {
			suggesting = false;
		}
		if (suggestError) {
			await tick();
			document.getElementById('suggest-error')?.focus();
		}
	}

	const submit: SubmitFunction = ({ cancel }) => {
		const found = validateJob(values(), { rubricLocked: locked });
		if (Object.keys(found).length > 0) {
			errors = found;
			cancel();
			void focusFirstError();
			return;
		}
		errors = {};
		saving = true;
		const submitted = JSON.stringify(values());
		return async ({ result }) => {
			if (result.type === 'failure') {
				signedOutDraft = null;
				saving = false;
				errors = (result.data?.errors as FieldErrors | undefined) ?? {};
				await focusFirstError();
				return;
			}
			if (result.type === 'success' || result.type === 'redirect') originalValues = submitted;
			await applyAction(result);
			saving = false;
		};
	};

	const returnQuery = $derived(
		new URLSearchParams({ redirectTo: page.url.pathname + page.url.search })
	);

	const describedBy = (field: string) => (errors[field] ? `${fieldId(field)}-error` : undefined);
	const inputClass = (field: string, extra = '') => [
		'w-full rounded-badge border bg-card px-3 text-base outline-hidden placeholder:text-helper focus:ring-2 focus:ring-focus [&[readonly]]:bg-subtle [&[readonly]]:text-muted',
		errors[field] ? 'border-danger' : 'border-line-strong',
		extra
	];
</script>

{#snippet fieldError(field: string)}
	{#if errors[field]}
		<p
			id="{fieldId(field)}-error"
			class="mt-1.5 flex items-start gap-1.5 text-body-sm text-danger-text"
		>
			<CircleAlert size={14} aria-hidden="true" class="mt-0.5 shrink-0" />
			{errors[field]}
		</p>
	{/if}
{/snippet}

{#snippet iconButton(b: {
	id?: string;
	label: string;
	disabled: boolean;
	onclick: () => void;
	icon: 'up' | 'down' | 'remove';
})}
	<button
		type="button"
		id={b.id}
		aria-label={b.label}
		disabled={b.disabled}
		onclick={b.onclick}
		class={[
			'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-body-sm font-semibold enabled:hover:bg-wash disabled:cursor-not-allowed disabled:text-muted touch:min-h-11',
			b.icon === 'remove' ? 'text-danger-text' : 'text-ink'
		]}
	>
		{#if b.icon === 'up'}
			<ArrowUp size={16} aria-hidden="true" /> Up
		{:else if b.icon === 'down'}
			<ArrowDown size={16} aria-hidden="true" /> Down
		{:else}
			<Trash2 size={16} aria-hidden="true" /> Remove
		{/if}
	</button>
{/snippet}

<svelte:window
	bind:innerHeight={viewportHeight}
	onresize={() => requestAnimationFrame(revealFocus)}
/>
<form
	method="POST"
	use:enhance={submit}
	novalidate
	class="job-editor"
	style:--job-actions-height={actionsHeight ? `${actionsHeight}px` : undefined}
	onfocusin={revealFocus}
>
	<nav aria-label="Breadcrumb" class="mb-1.5 flex flex-wrap items-center gap-1 text-[15px] lg:mb-5">
		<a
			class="inline-flex min-h-11 min-w-11 items-center font-semibold hover:underline"
			href={resolve('/dashboard/(recruiter)/jobs')}>Jobs</a
		>
		<ChevronRight size={15} class="shrink-0" aria-hidden="true" />
		{#if mode === 'edit' && page.params?.jobId}
			<a
				href={resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: page.params.jobId })}
				class="flex min-h-11 items-center font-semibold hover:underline">{jobTitle}</a
			>
			<ChevronRight size={15} class="shrink-0" aria-hidden="true" />
		{/if}
		<span class="shrink-0" aria-current="page">{mode === 'edit' ? 'Edit' : 'New job'}</span>
	</nav>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="jobs-heading">{mode === 'edit' ? 'Edit job' : 'New job'}</h1>
		<div
			class="job-actions flex-wrap items-center gap-y-2"
			bind:this={actionsBar}
			bind:offsetHeight={actionsHeight}
		>
			<p
				id={saveSummaryId}
				aria-live="polite"
				class="text-body-sm font-semibold text-muted max-lg:basis-full"
			>
				{rows.length} criteria · {spoken ? COPY.spoken : 'Text interview'}
			</p>
			<div class="flex min-w-0 flex-wrap items-center gap-2 max-lg:grow">
				<Button
					variant="secondary"
					href={cancelHref}
					class="h-auto! min-h-12 max-w-full py-2 whitespace-normal max-lg:flex-auto"
					>{COPY.cancel}</Button
				>
				<Button
					type="submit"
					variant="primary"
					loading={saving}
					aria-describedby={saveSummaryId}
					class="h-auto! min-h-12 max-w-full py-2 whitespace-normal max-lg:flex-auto"
				>
					{#if mode === 'create'}{saving ? COPY.creating : COPY.create}{:else}{saving
							? COPY.saving
							: COPY.save}{/if}
				</Button>
			</div>
		</div>
	</div>
	{#if atLimit}<Notice variant="neutral" class="mt-4">{LIMIT_MESSAGE}</Notice>{/if}
	{#if mode === 'edit'}<p class="mt-2 text-body-sm text-muted">
			Editing a job only affects interviews created after you save.
		</p>{/if}
	<div class="job-columns mt-[22px] lg:mt-[34px]">
		<section
			aria-labelledby="details-title"
			bind:offsetHeight={sheetHeight}
			class={[
				'job-details relative',
				sheetHeight > 0 && sheetHeight + 40 <= viewportHeight && 'lg:sticky lg:top-5'
			]}
		>
			<h2
				id="details-title"
				class="text-heading-sm leading-[1.08] font-extrabold tracking-[-0.03em] text-ink lg:text-[27px]"
			>
				{COPY.details}
			</h2>

			<div class="mt-4">
				<label for={fieldId('title')} class="mb-1.5 block text-base font-bold text-body"
					>{COPY.title}</label
				>
				<input
					id={fieldId('title')}
					name="title"
					bind:value={title}
					autocomplete="off"
					aria-invalid={errors.title ? true : undefined}
					aria-describedby={describedBy('title')}
					class={inputClass('title', 'h-11')}
				/>
				{@render fieldError('title')}
			</div>

			<div class="mt-5">
				<div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
					<label
						for={fieldId('description')}
						id="description-label"
						class="text-base font-bold text-body">{COPY.description}</label
					>
					<SegmentedControl
						mode="tabs"
						underline
						label={COPY.description}
						options={TABS}
						bind:value={tab}
					/>
				</div>
				<div
					class={[
						'rounded-badge border bg-card',
						errors.description ? 'border-danger' : 'border-line-strong'
					]}
				>
					<div
						id="description-panel-write"
						role="tabpanel"
						aria-labelledby="description-tab-write"
						hidden={tab !== 'write'}
					>
						<textarea
							id={fieldId('description')}
							name="description"
							bind:value={description}
							rows="6"
							aria-labelledby="description-label"
							aria-invalid={errors.description ? true : undefined}
							aria-describedby={['description-hint', describedBy('description')]
								.filter(Boolean)
								.join(' ')}
							class="block w-full resize-y rounded-badge bg-card p-3 text-base leading-[1.45] text-body"
						></textarea>
					</div>
					<div
						id="description-panel-preview"
						role="tabpanel"
						aria-labelledby="description-tab-preview"
						hidden={tab !== 'preview'}
						class="min-h-60 rounded-badge bg-card p-4"
					>
						{#if tab === 'preview'}<Markdown source={description} />{/if}
					</div>
				</div>
				{@render fieldError('description')}
				<div
					id="description-hint"
					class="mt-1.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-caption text-helper"
				>
					<span>{COPY.markdownHint} · {COPY.shownOnApply}</span>
					<span class={['font-mono', descriptionLength > DESCRIPTION_MAX && 'text-danger-text']}>
						{descriptionLength.toLocaleString('en-US')} / {DESCRIPTION_MAX.toLocaleString('en-US')}
					</span>
				</div>
			</div>

			<div class="mt-5">
				<label for={fieldId('status')} class="mb-1.5 block text-base font-bold">{COPY.status}</label
				>
				<select
					id={fieldId('status')}
					name="status"
					bind:value={status}
					aria-invalid={errors.status ? true : undefined}
					aria-describedby={['status-hint', describedBy('status')].filter(Boolean).join(' ')}
					class={inputClass('status', 'h-11')}
				>
					{#each STATUSES as option (option.value)}<option value={option.value}
							>{option.label}</option
						>{/each}
				</select>
				<p id="status-hint" class="mt-1.5 text-caption text-helper">{COPY.statusHint}</p>
				{@render fieldError('status')}
			</div>

			<div class="mt-5">
				<label
					class="flex cursor-pointer items-start gap-3 rounded-card bg-ai-tint p-4 has-focus-visible:ring-2 has-focus-visible:ring-focus"
				>
					<!-- The 20px box sits in a 44px hit area under a finger. -->
					<span class="grid shrink-0 place-items-center touch:-m-3 touch:size-11">
						<input
							type="checkbox"
							id={fieldId('spoken_english_required')}
							name="spoken_english_required"
							bind:checked={spoken}
							onchange={(e) => onSpokenChange(e.currentTarget.checked)}
							aria-invalid={errors.spoken_english_required ? true : undefined}
							aria-describedby={[
								'spoken-description',
								'spoken-limits',
								mode === 'edit' && applicantCount > 0 && 'spoken-sessions',
								describedBy('spoken_english_required')
							]
								.filter(Boolean)
								.join(' ')}
							class="mt-0.5 size-5 cursor-pointer accent-brand-strong outline-hidden"
						/>
					</span>
					<span class="min-w-0">
						<span class="block text-[15px] font-bold text-ink">{COPY.spoken}</span>
						<span id="spoken-description" class="mt-1 block text-body-sm text-ink">
							{COPY.spokenDescription}
						</span>
						<span id="spoken-limits" class="mt-1.5 block text-caption text-ai-text"
							>{COPY.spokenLimits}</span
						>
					</span>
				</label>
				{#if mode === 'edit' && applicantCount > 0}
					<p
						id="spoken-sessions"
						class="mt-2 flex items-start gap-1.5 text-body-sm text-warning-text"
					>
						<Clock size={14} aria-hidden="true" class="mt-0.5 shrink-0" />{sessionsNote(
							applicantCount
						)}
					</p>
				{/if}
				{#if aiReason !== null}
					<SpokenEnglishHint reason={aiReason} onTurnOn={turnOnSpoken} />
				{/if}
				{@render fieldError('spoken_english_required')}
			</div>
		</section>

		<section aria-labelledby="rubric-title" class="min-w-0">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2
					id="rubric-title"
					class="flex items-center gap-2 text-heading-sm leading-[1.08] font-extrabold tracking-[-0.03em] text-ink lg:text-[27px]"
				>
					{#if locked}<Lock size={16} aria-hidden="true" class="text-muted" />{/if}
					{COPY.rubric}
				</h2>
				{#if !locked}<Button
						id="suggest-button"
						variant="secondary"
						onclick={suggest}
						loading={suggesting}
						aria-expanded={asking}
					>
						{suggesting ? COPY.suggesting : COPY.suggest}
					</Button>
				{/if}
			</div>
			<p class="mt-3 text-body-sm text-muted">
				{locked ? lockedNote(applicantCount) : COPY.rubricHint}
			</p>
			{#if !locked}<p class="mt-1 text-caption text-helper">{COPY.suggestHint}</p>{/if}

			{#if asking}
				<Notice variant="ai" class="mt-4">
					<p>{replaceQuestion(rows.length)}</p>
					<div class="mt-2.5 flex flex-wrap gap-2">
						<Button size="sm" class="h-9" onclick={fetchSuggestion}>{COPY.replace}</Button>
						<Button size="sm" variant="secondary" class="h-9" onclick={keepMine}
							>{COPY.keepMine}</Button
						>
					</div>
				</Notice>
			{/if}

			{#if suggestError}
				<div
					id="suggest-error"
					tabindex="-1"
					role="alert"
					class="mt-4 flex items-start gap-2 rounded-input border border-danger bg-danger-tint p-3 text-body-sm text-danger-text"
				>
					<CircleAlert size={16} aria-hidden="true" class="mt-0.5 shrink-0" />
					<div>
						<p>
							{#if suggestError.kind === 'rate_limited'}
								Suggestions are used up for this hour.
								{#if suggestError.minutes}Try again in <span class="font-mono"
										>{suggestError.minutes} min</span
									>,{:else}Try again later,{/if}
								or write the criteria yourself.
							{:else if suggestError.kind === 'signed_out'}
								{COPY.signedOut}
							{:else}
								{COPY.unavailable}
							{/if}
						</p>
						{#if suggestError.kind === 'signed_out'}
							<!-- On its own line: a 44px link inside the text would push the first line down. -->
							<a
								href="{resolve('/dashboard/login')}?{returnQuery}"
								target="_blank"
								rel="noopener"
								class="inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden"
								>{COPY.signIn}</a
							>
						{/if}
					</div>
				</div>
			{:else if suggested}
				<Notice class="mt-4">
					<p><strong class="font-semibold">{COPY.suggestedTitle}</strong> {COPY.suggestedBody}</p>
				</Notice>
			{/if}

			{#if errors.rubric}
				<p
					id="rubric-error"
					tabindex="-1"
					class="mt-4 flex items-center gap-1.5 text-body-sm text-danger-text"
				>
					<CircleAlert size={14} aria-hidden="true" />{errors.rubric}
				</p>
			{/if}

			<p id="weight-hint" class="mt-2 text-body-sm text-muted">{COPY.weightHint}</p>
			<ol class="mt-4 border-b border-swiss-line">
				{#each rows as row, i (row.uid)}
					{@const at = `rubric[${i}]`}
					{@const weightField = at + '.weight'}
					{@const name = rowName(row, i)}
					<li class={['border-t py-5', rowError(i) ? 'border-danger' : 'border-line']}>
						<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
							<span
								aria-hidden="true"
								class="grid size-6.5 shrink-0 place-items-center rounded-full bg-wash font-mono text-caption font-bold text-brand-strong"
								>{i + 1}</span
							>
							<span class="min-w-0 flex-1 text-[15px] font-bold text-ink"
								>{row.label || `Criterion ${i + 1}`}</span
							>
							{#if !locked}
								<div class="ml-auto flex flex-wrap gap-1 max-sm:w-full max-sm:justify-between">
									{@render iconButton({
										id: `move-${row.uid}--1`,
										label: `Move ${name} up`,
										disabled: i === 0,
										onclick: () => move(i, -1),
										icon: 'up'
									})}
									{@render iconButton({
										id: `move-${row.uid}-1`,
										label: `Move ${name} down`,
										disabled: i === rows.length - 1,
										onclick: () => move(i, 1),
										icon: 'down'
									})}
									{@render iconButton({
										label: `Remove ${name}`,
										disabled: rows.length <= RUBRIC_MIN,
										onclick: () => remove(i),
										icon: 'remove'
									})}
								</div>
							{/if}
						</div>

						<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
							<div>
								<label for={fieldId(`${at}.label`)} class="mb-1 block text-base font-bold text-body"
									>{COPY.label}</label
								>
								<input
									id={fieldId(`${at}.label`)}
									name="{at}.label"
									value={row.label}
									oninput={(e) => setLabel(row, e.currentTarget.value)}
									readonly={locked}
									aria-invalid={errors[`${at}.label`] ? true : undefined}
									aria-describedby={describedBy(`${at}.label`)}
									class={inputClass(`${at}.label`, 'h-11')}
								/>
								{@render fieldError(`${at}.label`)}
							</div>
							<div>
								{#if locked}
									<span class="block text-base font-bold">{COPY.weight}</span>
									<input type="hidden" name="{at}.weight" value={row.weight} />
									<p class="mt-3">{WEIGHTS[row.weight - 1]?.label ?? row.weight}</p>
								{:else}
									<label for={fieldId(weightField)} class="mb-1 block text-base font-bold"
										>{COPY.weight}</label
									>
									<select
										name={weightField}
										id={fieldId(weightField)}
										bind:value={row.weight}
										aria-invalid={errors[weightField] ? true : undefined}
										aria-describedby={['weight-hint', describedBy(weightField)]
											.filter(Boolean)
											.join(' ')}
										class={inputClass(weightField, 'h-11')}
									>
										{#each WEIGHTS as option (option.value)}<option value={option.value}
												>{option.label}</option
											>{/each}
									</select>
								{/if}
								{@render fieldError(weightField)}
							</div>
							<div class="sm:col-span-2">
								<label
									for={fieldId(`${at}.description`)}
									class="mb-1 block text-base font-bold text-body"
								>
									{COPY.criterionDescription}
								</label>
								<textarea
									id={fieldId(`${at}.description`)}
									name="{at}.description"
									bind:value={row.description}
									rows="2"
									readonly={locked}
									aria-invalid={errors[`${at}.description`] ? true : undefined}
									aria-describedby={describedBy(`${at}.description`)}
									class={inputClass(
										`${at}.description`,
										'block [field-sizing:content] min-h-16 resize-y py-2'
									)}></textarea>
								{@render fieldError(`${at}.description`)}
							</div>
							<details class="group min-w-0 sm:col-span-2" open={Boolean(errors[`${at}.key`])}>
								<summary
									class="inline-flex min-h-11 max-w-full cursor-pointer list-none flex-wrap items-center gap-1.5 rounded-sm text-body-sm font-semibold text-muted outline-hidden hover:text-ink focus-visible:ring-2 focus-visible:ring-focus touch:min-h-11 [&::-webkit-details-marker]:hidden"
								>
									<ChevronRight
										size={14}
										aria-hidden="true"
										class="transition-transform group-open:rotate-90 motion-reduce:transition-none"
									/>
									{COPY.advanced} · key
									<code class="min-w-0 font-mono text-caption">{row.key || '—'}</code>
								</summary>
								<div class="mt-2">
									<label for={fieldId(`${at}.key`)} class="mb-1 block text-base font-bold text-body"
										>{COPY.key}</label
									>
									<input
										id={fieldId(`${at}.key`)}
										name="{at}.key"
										value={row.key}
										oninput={(e) => {
											row.key = e.currentTarget.value;
											row.keyEdited = true;
										}}
										readonly={locked}
										autocomplete="off"
										spellcheck="false"
										aria-invalid={errors[`${at}.key`] ? true : undefined}
										aria-describedby={[`${fieldId(`${at}.key`)}-hint`, describedBy(`${at}.key`)]
											.filter(Boolean)
											.join(' ')}
										class={inputClass(`${at}.key`, 'h-11 font-mono sm:text-body-sm')}
									/>
									<p id="{fieldId(`${at}.key`)}-hint" class="mt-1.5 text-caption text-helper">
										{COPY.keyHint}
									</p>
									{@render fieldError(`${at}.key`)}
								</div>
							</details>
						</div>
					</li>
				{/each}
			</ol>

			<div class="mt-3 flex items-center justify-between">
				{#if !locked}
					<Button variant="secondary" onclick={add} disabled={rows.length >= RUBRIC_MAX}>
						<Plus size={16} aria-hidden="true" />{COPY.add}
					</Button>
				{/if}
				<span class="font-mono text-caption text-helper">{rows.length} / {RUBRIC_MAX}</span>
			</div>
		</section>

		{#if errors.form}
			<div
				id="form-error"
				tabindex="-1"
				role="alert"
				class="col-span-full flex items-start gap-2 rounded-input border border-danger bg-danger-tint p-3 text-body-sm text-danger-text"
			>
				<CircleAlert size={16} aria-hidden="true" class="mt-0.5 shrink-0" />
				<p>{errors.form}</p>
			</div>
		{/if}
	</div>
</form>

<Dialog
	bind:this={discardDialog}
	title="Discard this draft?"
	description="Saved jobs will stay unchanged."
>
	<div class="flex flex-wrap justify-end gap-2">
		<Button variant="secondary" data-autofocus onclick={() => discardDialog.close()}
			>Keep editing</Button
		>
		<Button variant="destructive" onclick={discardDraft}>Discard draft</Button>
	</div>
</Dialog>
