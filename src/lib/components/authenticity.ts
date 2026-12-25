// Copy and display rules for the advisory answer-authenticity card and the per-answer entry line.
import type { Authenticity, MessageEntry, RecruiterMessage } from '$lib/server/api/types';
import { isSpoken } from './voice-review';

export type AuthenticityTone = Authenticity['level'] | 'unassessed';

const LEVELS: Record<AuthenticityTone, { label: string; summary: string }> = {
	likely: {
		label: 'Likely concern',
		summary:
			"Some answers may not be in the applicant's own words. Read them in the transcript before you decide."
	},
	possible: {
		label: 'Possible concern',
		summary: 'One signal stands out, but it has an ordinary explanation too.'
	},
	none: { label: 'No concern', summary: 'All answers were typed at a normal pace.' },
	unassessed: {
		label: 'Not assessed',
		summary: 'The check did not run or did not finish. Review the transcript as usual.'
	}
};

export const AUTHENTICITY_ADVISORY =
	'Advisory only. It never changes a score or rejects anyone; you decide.';

const checkedFormat = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23',
	timeZone: 'UTC'
});

/** "No concern" in words that fit how this applicant answered. */
function noConcern(messages: readonly RecruiterMessage[]): string {
	const answers = messages.filter(({ role }) => role === 'applicant');
	const spoken = answers.filter(isSpoken).length;
	if (spoken === 0) return LEVELS.none.summary;
	return spoken === answers.length
		? 'The spoken answers fit a live conversation.'
		: 'The typed and spoken answers fit a live conversation.';
}

export function authenticityView(
	authenticity: Authenticity | null,
	messages: readonly RecruiterMessage[] = []
) {
	const tone: AuthenticityTone = authenticity?.level ?? 'unassessed';
	return {
		label: LEVELS[tone].label,
		summary: tone === 'none' ? noConcern(messages) : LEVELS[tone].summary,
		tone,
		reasons: authenticity?.reasons ?? [],
		checked: authenticity
			? `Checked ${checkedFormat.format(new Date(authenticity.assessed_at))}.`
			: null
	};
}

/** The line under an applicant answer, or `null` when no entry was recorded. */
export function entryLine(entry: MessageEntry | null) {
	if (!entry) return null;
	const { pasted_chars: pasted, typed_chars: typed } = entry;
	const seconds = Math.max(1, Math.round(entry.duration_ms / 1000));
	const mostlyPasted = pasted > typed;
	const chars = (count: number) => `${count} ${count === 1 ? 'character' : 'characters'}`;
	return {
		text: mostlyPasted
			? `Mostly pasted: ${chars(pasted)} pasted, ${typed} typed, in ${seconds} s`
			: `Mostly typed: ${chars(typed)} typed, ${pasted} pasted, in ${seconds} s`,
		label: `${pasted} characters pasted, ${typed} typed, in ${seconds} seconds`,
		pasted: mostlyPasted
	};
}
