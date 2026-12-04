// The hero's one interview turn (K-R10). Static demo copy, word for word from the spec.
const before = 'I ran EXPLAIN ANALYZE before touching anything. ';
const quote =
	'The filter used customer and date with no matching index, so it was a sequential scan over 40 million rows.';
const after = ' A composite index fixed it.';

export const HERO = {
	header: 'Interview, question 3 of 6',
	question: 'A report page got slow after a release. How did you find the cause?',
	before,
	quote,
	after,
	answer: before + quote + after,
	check: 'Code check: the quote is in the transcript',
	criterion: 'System design',
	score: 4,
	rationale: 'Measured before changing anything, and explained why the index fit the filter.'
};

/** The last frame: question, dots, answer, quote, code check, score card. */
export const LAST_FRAME = 6;
/** Characters typed per tick, and the tick. */
export const TYPE_STEP = 3;
export const TYPE_TICK = 24;
/** When frames 1–3 start, in ms from the start. */
export const LEAD_IN = [300, 1100, 2300];
/** When frames 4–6 start, in ms after the answer is typed out. */
export const AFTER_TYPING = [350, 1250, 2050];
