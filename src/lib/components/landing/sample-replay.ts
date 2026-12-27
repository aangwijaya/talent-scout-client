import type { NodeId } from '$lib/server/api/types';
import { edgeId } from '$lib/stores/graph';
import { PLAIN_NAMES, RUN_ORDER } from '../graph-copy';
import type { GraphLine, GraphStep, Moment } from '../graph-replay';

/** The fixed events of the landing replay. Made up for this page: they are never a real run. */
const EVENTS: [step: NodeId, state: string, text: string, transition?: 'follow_up' | 'retry'][] = [
	[
		'planner',
		'Plan',
		'The planner turns the job and rubric into interview topics. This sample starts with a slow report page.'
	],
	[
		'plan_check',
		'Valid plan',
		'The plan covers the required topics and criteria. The interviewer can begin.'
	],
	[
		'interviewer',
		'Question',
		'“A report page got slow after a release. How did you find the cause?”'
	],
	[
		'judge',
		'Needs detail',
		'The answer mentions a missing index. The judge asks for evidence of how the candidate diagnosed it.'
	],
	[
		'guard',
		'Follow-up',
		'The guard sends the interview back to step 03 for a follow-up on the query plan.'
	],
	[
		'interviewer',
		'Follow-up',
		'“What did the query plan show?” The candidate describes a sequential scan over 40 million rows.',
		'follow_up'
	],
	[
		'judge',
		'Enough detail',
		'The candidate measured the query, identified the cause and explained the fix.'
	],
	[
		'guard',
		'Finish',
		'The interview has enough evidence. The guard passes the transcript to the scorer.'
	],
	[
		'scorer',
		'First score',
		'The scorer proposes 4/5 for system design. Its supporting quote needs to match the transcript exactly.'
	],
	['evidence_check', 'Mismatch', 'The quote differs. The scorer retries.'],
	[
		'scorer',
		'Retry 2 of 3',
		'The scorer keeps the proposed rating and replaces “records” with the candidate’s exact word, “rows”.',
		'retry'
	],
	[
		'evidence_check',
		'Verified',
		'The quote now matches. The recruiter still decides whether the rating is justified.'
	],
	[
		'authenticity',
		'Advisory',
		'This example was mostly typed. This is reported separately and never changes the score.'
	],
	[
		'fluency',
		'Skipped',
		'This example used text only. Spoken English is assessed only for voice interviews.'
	],
	[
		'recruiter_gate',
		'Human review',
		'The recruiter reviews the evidence and decides who moves forward. The AI cannot shortlist or reject anyone.'
	]
];

/** The events where the quote is wrong, and where it matches. */
export const MISMATCH = 10;
export const VERIFIED = 12;

export const SAMPLE: (Moment & { state: string; detail: string })[] = EVENTS.map(
	([step, state, detail, label], i) => ({
		edge: i ? { from: EVENTS[i - 1][0], to: step, label } : undefined,
		step,
		state,
		detail,
		title: `${PLAIN_NAMES[step]} · ${state}`
	})
);

/** The steps after the first `position` events. */
export const sampleSteps = (position: number): GraphStep[] =>
	RUN_ORDER.map((id) => {
		const last = SAMPLE.slice(0, position).findLastIndex(({ step }) => step === id);
		if (last === -1) return { id, visual: 'idle', status: 'Idle' };
		const status = SAMPLE[last].state;
		if (id === 'fluency') return { id, visual: 'skipped', status };
		if (last === position - 1) return { id, visual: 'running', status };
		if (id === 'scorer' && position === MISMATCH) return { id, visual: 'retry', status };
		return { id, visual: 'passed', status: 'Passed' };
	});

/** The retry lines this sample never takes. */
const UNUSED_RETRIES = ['planner>planner', 'plan_check>planner', 'interviewer>interviewer'];
/** The line that led to each event. */
const LED_BY = SAMPLE.slice(1).map(({ step }, i) => edgeId(SAMPLE[i].step, step));

export function sampleLines(position: number): GraphLine[] {
	const taken = LED_BY.slice(0, position - 1);
	return [...new Set([...LED_BY, ...UNUSED_RETRIES])].map((id) => ({
		id,
		state: id === taken.at(-1) ? 'latest' : taken.includes(id) ? 'taken' : 'idle',
		retry: id === 'evidence_check>scorer' || UNUSED_RETRIES.includes(id)
	}));
}
