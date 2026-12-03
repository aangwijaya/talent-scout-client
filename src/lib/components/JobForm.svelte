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
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Markdown from '$lib/markdown/Markdown.svelte';
	import type { JobStatus, RubricCriterion } from '$lib/server/api/types';
	import Button from './Button.svelte';
	import Notice from './Notice.svelte';
	import SegmentedControl from './SegmentedControl.svelte';
	import SpokenEnglishHint from './SpokenEnglishHint.svelte';
	import {
		DESCRIPTION_MAX,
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
	};

	let {
		mode,
		initial,
		locked = false,
		applicantCount = 0,
		errors: serverErrors,
		cancelHref
	}: Props = $props();

	const COPY = {
		details: 'Details',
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
		{ value: '1', label: 'Low' },
		{ value: '2', label: 'Normal' },
		{ value: '3', label: 'High' }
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
	const blank = (): Row => toRow({ key: '', label: '', description: '', weight: 1 }, false);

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

	async function focusFirstError() {
		await tick();
		const target =
			document.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]') ??
			document.getElementById('form-error') ??
			document.getElementById('rubric-error');
		target?.focus();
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
		return async ({ result }) => {
			if (result.type === 'failure') {
				saving = false;
				errors = (result.data?.errors as FieldErrors | undefined) ?? {};
				await focusFirstError();
				return;
			}
			await applyAction(result);
			saving = false;
		};
	};

	const returnQuery = $derived(
		new URLSearchParams({ redirectTo: page.url.pathname + page.url.search })
	);

	const describedBy = (field: string) => (errors[field] ? `${fieldId(field)}-error` : undefined);
	const inputClass = (field: string, extra = '') => [
		'w-full rounded-input border bg-card px-3 text-base outline-hidden placeholder:text-helper focus:ring-2 focus:ring-focus read-only:bg-subtle read-only:text-muted',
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
			'grid size-9 cursor-pointer place-items-center rounded-full border border-line bg-card outline-hidden hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-subtle disabled:bg-subtle disabled:text-line-strong touch:size-11',
			b.icon === 'remove' ? 'text-danger-text' : 'text-ink'
		]}
	>
		{#if b.icon === 'up'}
			<ArrowUp size={16} aria-hidden="true" />
		{:else if b.icon === 'down'}
			<ArrowDown size={16} aria-hidden="true" />
		{:else}
			<Trash2 size={16} aria-hidden="true" />
		{/if}
	</button>
{/snippet}

<form method="POST" use:enhance={submit} novalidate class="flex flex-col gap-[18px]">
	<section
		aria-labelledby="details-title"
		class="rounded-card border border-line bg-card p-4 shadow-card sm:p-6"
	>
		<h2 id="details-title" class="text-subheading font-semibold text-ink">{COPY.details}</h2>

		<div class="mt-4">
			<label for={fieldId('title')} class="mb-1.5 block font-medium text-body">{COPY.title}</label>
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
				<label for={fieldId('description')} id="description-label" class="font-medium text-body"
					>{COPY.description}</label
				>
				<SegmentedControl mode="tabs" label={COPY.description} options={TABS} bind:value={tab} />
			</div>
			<div
				class={[
					'overflow-hidden rounded-input border',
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
						rows="11"
						aria-labelledby="description-label"
						aria-invalid={errors.description ? true : undefined}
						aria-describedby={['description-hint', describedBy('description')]
							.filter(Boolean)
							.join(' ')}
						class="block w-full resize-y bg-card p-3 font-mono text-base leading-[1.6] text-body outline-hidden focus:ring-2 focus:ring-focus focus:ring-inset sm:text-body-sm"
					></textarea>
				</div>
				<div
					id="description-panel-preview"
					role="tabpanel"
					aria-labelledby="description-tab-preview"
					hidden={tab !== 'preview'}
					class="min-h-60 bg-card p-4"
				>
					{#if tab === 'preview'}<Markdown source={description} />{/if}
				</div>
			</div>
			<div id="description-hint" class="mt-1.5 flex justify-between gap-3 text-caption text-helper">
				<span>{COPY.markdownHint} · {COPY.shownOnApply}</span>
				<span class={['font-mono', descriptionLength > DESCRIPTION_MAX && 'text-danger-text']}>
					{descriptionLength.toLocaleString('en-US')} / {DESCRIPTION_MAX.toLocaleString('en-US')}
				</span>
			</div>
			{@render fieldError('description')}
		</div>

		<div class="mt-5">
			<span class="mb-1.5 block font-medium text-body">{COPY.status}</span>
			<input type="hidden" name="status" value={status} />
			<SegmentedControl
				mode="radio"
				label={COPY.status}
				options={STATUSES}
				bind:value={status}
				invalid={Boolean(errors.status)}
				describedby={describedBy('status')}
			/>
			<p class="mt-1.5 text-caption text-helper">{COPY.statusHint}</p>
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

	<section
		aria-labelledby="rubric-title"
		class="rounded-card border border-line bg-card p-4 shadow-card sm:p-6"
	>
		<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
			<div>
				<h2
					id="rubric-title"
					class="flex items-center gap-2 text-subheading font-semibold text-ink"
				>
					{#if locked}<Lock size={16} aria-hidden="true" class="text-muted" />{/if}
					{COPY.rubric}
				</h2>
				<p class="mt-1 text-body-sm text-muted">
					{locked ? lockedNote(applicantCount) : COPY.rubricHint}
				</p>
			</div>
			{#if !locked}
				<div class="flex shrink-0 flex-col items-start gap-1 sm:items-end">
					<Button
						id="suggest-button"
						variant="ai"
						onclick={suggest}
						loading={suggesting}
						aria-expanded={asking}
					>
						{suggesting ? COPY.suggesting : COPY.suggest}
					</Button>
					<span class="text-caption text-helper">{COPY.suggestHint}</span>
				</div>
			{/if}
		</div>

		{#if asking}
			<Notice variant="ai" class="mt-4">
				<p>{replaceQuestion(rows.length)}</p>
				<div class="mt-2.5 flex flex-wrap gap-2">
					<Button size="sm" class="h-9" onclick={fetchSuggestion}>{COPY.replace}</Button>
					<Button size="sm" variant="ghost" class="h-9" onclick={keepMine}>{COPY.keepMine}</Button>
				</div>
			</Notice>
		{/if}

		{#if suggestError}
			<div
				role="alert"
				class="mt-4 flex items-start gap-2 rounded-input border border-danger bg-danger-tint p-3 text-body-sm text-danger-text"
			>
				<CircleAlert size={16} aria-hidden="true" class="mt-0.5 shrink-0" />
				<p>
					{#if suggestError.kind === 'rate_limited'}
						Suggestions are used up for this hour.
						{#if suggestError.minutes}Try again in <span class="font-mono"
								>{suggestError.minutes} min</span
							>,{:else}Try again later,{/if}
						or write the criteria yourself.
					{:else if suggestError.kind === 'signed_out'}
						{COPY.signedOut}
						<a
							href="{resolve('/dashboard/login')}?{returnQuery}"
							target="_blank"
							rel="noopener"
							class="rounded-sm font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden"
							>{COPY.signIn}</a
						>
					{:else}
						{COPY.unavailable}
					{/if}
				</p>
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

		<ol class="mt-4 flex flex-col gap-3">
			{#each rows as row, i (row.uid)}
				{@const at = `rubric[${i}]`}
				{@const name = rowName(row, i)}
				<li
					class={['rounded-card border bg-card p-4', rowError(i) ? 'border-danger' : 'border-line']}
				>
					<div class="flex items-center gap-3">
						<span
							aria-hidden="true"
							class="grid size-6.5 shrink-0 place-items-center rounded-full bg-wash font-mono text-caption font-bold text-brand-strong"
							>{i + 1}</span
						>
						<span class="min-w-0 flex-1 truncate text-[15px] font-bold text-ink"
							>{row.label || `Criterion ${i + 1}`}</span
						>
						{#if !locked}
							<div class="flex shrink-0 gap-1">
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

					<div class="mt-3 flex flex-col gap-3">
						<div>
							<label
								for={fieldId(`${at}.label`)}
								class="mb-1 block text-body-sm font-medium text-body">{COPY.label}</label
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
							<label
								for={fieldId(`${at}.description`)}
								class="mb-1 block text-body-sm font-medium text-body"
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
								class={inputClass(`${at}.description`, 'block resize-y py-2')}></textarea>
							{@render fieldError(`${at}.description`)}
						</div>
						<div>
							<span class="mb-1 block text-body-sm font-medium text-body">{COPY.weight}</span>
							<input type="hidden" name="{at}.weight" value={row.weight} />
							{#if locked}
								<p class="text-body-sm text-ink">
									{WEIGHTS[row.weight - 1]?.label ?? row.weight}
								</p>
							{:else}
								<SegmentedControl
									mode="radio"
									label="{COPY.weight} for {name}"
									options={WEIGHTS}
									value={String(row.weight)}
									onchange={(value) => (row.weight = Number(value))}
									invalid={Boolean(errors[`${at}.weight`])}
									describedby={describedBy(`${at}.weight`)}
								/>
							{/if}
							<p class="mt-1.5 text-caption text-helper">{COPY.weightHint}</p>
							{@render fieldError(`${at}.weight`)}
						</div>
						<details class="group" open={Boolean(errors[`${at}.key`])}>
							<summary
								class="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-sm text-body-sm font-semibold text-muted outline-hidden hover:text-ink focus-visible:ring-2 focus-visible:ring-focus touch:min-h-11 [&::-webkit-details-marker]:hidden"
							>
								<ChevronRight
									size={14}
									aria-hidden="true"
									class="transition-transform group-open:rotate-90 motion-reduce:transition-none"
								/>
								{COPY.advanced} · key <code class="font-mono text-caption">{row.key || '—'}</code>
							</summary>
							<div class="mt-2">
								<label
									for={fieldId(`${at}.key`)}
									class="mb-1 block text-body-sm font-medium text-body">{COPY.key}</label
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

		{#if !locked}
			<div class="mt-3 flex items-center justify-between">
				<Button onclick={add} disabled={rows.length >= RUBRIC_MAX}>
					<Plus size={16} aria-hidden="true" />{COPY.add}
				</Button>
				<span class="font-mono text-caption text-helper">{rows.length} / {RUBRIC_MAX}</span>
			</div>
		{/if}
	</section>

	{#if errors.form}
		<div
			id="form-error"
			tabindex="-1"
			role="alert"
			class="flex items-start gap-2 rounded-input border border-danger bg-danger-tint p-3 text-body-sm text-danger-text"
		>
			<CircleAlert size={16} aria-hidden="true" class="mt-0.5 shrink-0" />
			<p>{errors.form}</p>
		</div>
	{/if}

	<div
		class="sticky bottom-0 z-10 -mx-4 border-t border-line bg-card px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6"
	>
		<div class="flex gap-3 sm:justify-end">
			<Button href={cancelHref} class="max-sm:h-12 max-sm:flex-1">{COPY.cancel}</Button>
			<Button type="submit" variant="primary" loading={saving} class="max-sm:h-12 max-sm:flex-[2]">
				{#if mode === 'create'}{saving ? COPY.creating : COPY.create}{:else}{saving
						? COPY.saving
						: COPY.save}{/if}
			</Button>
		</div>
	</div>
</form>
