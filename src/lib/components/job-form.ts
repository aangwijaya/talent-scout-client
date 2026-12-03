// Pure helpers for the job create/edit form, shared by its page actions and the editor.
// The rules mirror docs/API.md "Job validation"; the server stays the authority.
import type { JobStatus, JobUpdateRequest, RubricCriterion } from '$lib/server/api/types';

export const JOB_LIMIT = 20;
export const LIMIT_MESSAGE =
	"You've reached the limit of 20 jobs. Edit an existing job instead of creating a new one.";
export const DESCRIPTION_MAX = 12_000;
export const RUBRIC_MIN = 3;
export const RUBRIC_MAX = 6;

/** Roving-tabindex keys for a tablist (WAI-ARIA tabs): the tab a key moves to, or null. */
export function tabFromKey<T>(key: string, current: T, tabs: readonly T[]): T | null {
	const at = tabs.indexOf(current);
	if (key === 'ArrowRight') return tabs[(at + 1) % tabs.length];
	if (key === 'ArrowLeft') return tabs[(at - 1 + tabs.length) % tabs.length];
	if (key === 'Home') return tabs[0];
	if (key === 'End') return tabs[tabs.length - 1];
	return null;
}

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;
const KEY_MAX = 40;
const CRITERION_FIELDS = ['key', 'label', 'description', 'weight'] as const;
const CRITERION_FIELD = /^rubric\[(\d+)\]\.(key|label|description|weight)$/;
const JOB_FIELDS = ['title', 'description', 'status', 'spoken_english_required', 'rubric'] as const;

export type JobValues = {
	title: string;
	description: string;
	status: JobStatus;
	spoken_english_required: boolean;
	rubric: RubricCriterion[];
};

/** Field path (`title`, `rubric[1].key`) → message. `form` holds errors that belong to no input. */
export type FieldErrors = Record<string, string>;

export const MESSAGES = {
	title: 'Use 3 to 120 characters.',
	description: 'Use 50 to 12,000 characters.',
	status: 'Choose Open or Closed.',
	rubric: 'Add 3 to 6 criteria.',
	key: 'Use 2 to 40 lowercase letters, digits or _, starting with a letter.',
	duplicateKey: 'Each key must be unique.',
	label: 'Use 2 to 60 characters.',
	criterionDescription: 'Use 10 to 300 characters.',
	weight: 'Pick a weight of ×1, ×2 or ×3.'
};

/** Characters as the API counts them (code points, not UTF-16 units). */
export const charCount = (value: string) => [...value].length;

const within = (value: string, min: number, max: number) => {
	const length = charCount(value);
	return length >= min && length <= max;
};

/** Lowercase, `_` for anything else, starting with a letter, 40 characters at most. */
export function keyFromLabel(label: string): string {
	return label
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^[^a-z]+/, '')
		.slice(0, KEY_MAX)
		.replace(/_+$/, '');
}

export function validateJob(
	values: JobValues,
	{ rubricLocked = false }: { rubricLocked?: boolean } = {}
): FieldErrors {
	const errors: FieldErrors = {};
	if (!within(values.title, 3, 120)) errors.title = MESSAGES.title;
	if (!within(values.description, 50, DESCRIPTION_MAX)) errors.description = MESSAGES.description;
	if (values.status !== 'open' && values.status !== 'closed') errors.status = MESSAGES.status;
	if (rubricLocked) return errors;

	const { rubric } = values;
	if (rubric.length < RUBRIC_MIN || rubric.length > RUBRIC_MAX) errors.rubric = MESSAGES.rubric;
	const seen = new Set<string>();
	rubric.forEach((criterion, i) => {
		const at = `rubric[${i}]`;
		if (!KEY_PATTERN.test(criterion.key)) errors[`${at}.key`] = MESSAGES.key;
		else if (seen.has(criterion.key)) errors[`${at}.key`] = MESSAGES.duplicateKey;
		seen.add(criterion.key);
		if (!within(criterion.label, 2, 60)) errors[`${at}.label`] = MESSAGES.label;
		if (!within(criterion.description, 10, 300)) {
			errors[`${at}.description`] = MESSAGES.criterionDescription;
		}
		if (!Number.isInteger(criterion.weight) || criterion.weight < 1 || criterion.weight > 3) {
			errors[`${at}.weight`] = MESSAGES.weight;
		}
	});
	return errors;
}

/** The form field a server `details.field` names, or `form` when it names none of them. */
export function mapServerField(details: Record<string, unknown> | null, rubricLength: number) {
	const field = details?.field;
	if (typeof field !== 'string') return 'form';
	if (JOB_FIELDS.some((name) => name === field)) return field;
	const match = CRITERION_FIELD.exec(field);
	return match && Number(match[1]) < rubricLength ? field : 'form';
}

/** `rubric[1].key` → `field-rubric-1-key`: the id of the input whose `name` is that path. */
/**
 * Errors after rubric rows change places: errors not tied to a row stay, and each row error
 * moves to the row's new index `to(i)`, or is dropped when `to` returns null (the row is gone).
 */
export function remapRowErrors(
	errors: FieldErrors,
	to: (index: number) => number | null
): FieldErrors {
	return Object.fromEntries(
		Object.entries(errors).flatMap(([field, message]) => {
			const match = /^rubric\[(\d+)\]\.(.+)$/.exec(field);
			if (!match) return [[field, message]];
			const index = to(Number(match[1]));
			return index === null ? [] : [[`rubric[${index}].${match[2]}`, message]];
		})
	);
}

export function fieldId(path: string): string {
	return `field-${path.replace(/[[\].]+/g, '-').replace(/-$/, '')}`;
}

/** The API refuses any `rubric` once a job has applications, even an unchanged one. */
export function patchBody(
	values: JobValues,
	{ rubricLocked }: { rubricLocked: boolean }
): JobUpdateRequest {
	const { rubric, ...rest } = values;
	return rubricLocked ? rest : { ...rest, rubric };
}

/** Reads the fields named by their contract paths (`rubric[0].key`, …), in index order. */
export function parseJobForm(form: FormData): JobValues {
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	const indexes = new Set<number>();
	for (const name of form.keys()) {
		const match = CRITERION_FIELD.exec(name);
		if (match) indexes.add(Number(match[1]));
	}
	const rubric = [...indexes]
		.sort((a, b) => a - b)
		.map((i) => {
			const [key, label, description, weight] = CRITERION_FIELDS.map((f) =>
				text(`rubric[${i}].${f}`)
			);
			return { key, label, description, weight: Number(weight) };
		});
	return {
		title: text('title'),
		description: text('description'),
		status: text('status') === 'closed' ? 'closed' : 'open',
		// A checked checkbox sends "on"; an unchecked one sends nothing.
		spoken_english_required: form.has('spoken_english_required'),
		rubric
	};
}

/** What the BFF suggest endpoint answers. */
export type SuggestResult =
	| {
			ok: true;
			rubric: RubricCriterion[];
			spoken_english_required: boolean;
			spoken_english_reason: string;
	  }
	| { ok: false; status: number; retry_after_seconds: number | null };

/** The AI's reason to turn spoken English on, or null when there is nothing to suggest. */
export function spokenHint(result: SuggestResult | null, switchOn: boolean): string | null {
	if (!result?.ok || !result.spoken_english_required || switchOn) return null;
	return result.spoken_english_reason;
}

/**
 * The suggestion to remember for the hint. One that arrives while the switch is already on has
 * nothing to suggest, and must not bring the hint back if the recruiter turns the switch off later.
 */
export function suggestionToKeep(result: SuggestResult, switchOn: boolean): SuggestResult | null {
	return switchOn ? null : result;
}

export const sessionsNote = (n: number) =>
	`Changing this applies to invites sent after you save. ${
		n === 1
			? 'The 1 interview already sent keeps its mode.'
			: `The ${n} interviews already sent keep their mode.`
	}`;

export type SuggestError =
	| { kind: 'rate_limited'; minutes: number | null }
	| { kind: 'signed_out' }
	| { kind: 'unavailable' };

export function retryAfterMinutes(seconds: number | null): number | null {
	if (seconds === null || !Number.isFinite(seconds)) return null;
	return Math.max(1, Math.ceil(seconds / 60));
}

/** A failed suggestion never touches the current criteria. */
export function applySuggestion(
	current: RubricCriterion[],
	result: SuggestResult
): { rubric: RubricCriterion[]; error: SuggestError | null } {
	if (result.ok) return { rubric: result.rubric, error: null };
	if (result.status === 429) {
		return {
			rubric: current,
			error: { kind: 'rate_limited', minutes: retryAfterMinutes(result.retry_after_seconds) }
		};
	}
	if (result.status === 401) return { rubric: current, error: { kind: 'signed_out' } };
	return { rubric: current, error: { kind: 'unavailable' } };
}
