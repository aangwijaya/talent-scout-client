// The landing's run line (K-R10): one static, decorative demo run on a metro line.

export type StationKind = 'ai' | 'advisory' | 'code' | 'you';
export type StationState = 'idle' | 'running' | 'passed' | 'retry' | 'failed' | 'waiting';
export type Point = { x: number; y: number };

export type Station = {
	id: string;
	name: string;
	mono: string;
	kind: StationKind;
	desktop: Point & { label: 'above' | 'below' };
	phone: Point;
};

export const STATIONS: Station[] = [
	{
		id: 'plan',
		name: 'Plan interview',
		mono: 'P',
		kind: 'ai',
		desktop: { x: 30, y: 150, label: 'below' },
		phone: { x: 50, y: 20 }
	},
	{
		id: 'check',
		name: 'Check plan',
		mono: '{ }',
		kind: 'code',
		desktop: { x: 145, y: 100, label: 'above' },
		phone: { x: 58, y: 74 }
	},
	{
		id: 'ask',
		name: 'Ask questions',
		mono: 'I',
		kind: 'ai',
		desktop: { x: 268, y: 76, label: 'below' },
		phone: { x: 46, y: 128 }
	},
	{
		id: 'judge',
		name: 'Judge answer',
		mono: 'J',
		kind: 'ai',
		desktop: { x: 380, y: 128, label: 'below' },
		phone: { x: 54, y: 182 }
	},
	{
		id: 'pick',
		name: 'Pick next step',
		mono: '{ }',
		kind: 'code',
		desktop: { x: 490, y: 84, label: 'below' },
		phone: { x: 62, y: 236 }
	},
	{
		id: 'score',
		name: 'Score answers',
		mono: 'S',
		kind: 'ai',
		desktop: { x: 626, y: 138, label: 'above' },
		phone: { x: 48, y: 296 }
	},
	{
		id: 'evidence',
		name: 'Check evidence',
		mono: '{ }',
		kind: 'code',
		desktop: { x: 742, y: 168, label: 'above' },
		phone: { x: 56, y: 356 }
	},
	{
		id: 'auth',
		name: 'Authenticity',
		mono: 'A',
		kind: 'advisory',
		desktop: { x: 862, y: 118, label: 'below' },
		phone: { x: 44, y: 408 }
	},
	{
		id: 'english',
		name: 'Spoken English',
		mono: 'E',
		kind: 'advisory',
		desktop: { x: 950, y: 92, label: 'above' },
		phone: { x: 52, y: 452 }
	},
	{
		id: 'you',
		name: 'Your decision',
		mono: 'You',
		kind: 'you',
		desktop: { x: 1050, y: 150, label: 'below' },
		phone: { x: 54, y: 516 }
	}
];

export const KIND_TEXT: Record<StationKind, string> = {
	ai: 'AI step',
	advisory: 'AI step, advisory',
	code: 'code check',
	you: 'your step'
};

export const STATE_TEXT: Record<StationState, string> = {
	idle: 'Not yet',
	running: 'Running',
	passed: 'Passed',
	retry: 'Retry 2/3',
	failed: 'Failed',
	waiting: 'Your turn'
};

export type RunEvent = { sentence: string; name: string; set: Record<string, StationState> };

export const RUN_EVENTS: RunEvent[] = [
	{ sentence: 'Planner is writing the interview plan', name: 'planner', set: { plan: 'running' } },
	{
		sentence: 'Code checked the plan: six questions, every criterion covered',
		name: 'plan.checked',
		set: { plan: 'passed', check: 'passed' }
	},
	{ sentence: 'Interviewer asked question 1', name: 'question.asked', set: { ask: 'running' } },
	{
		sentence: 'Judge read answer 1 and asked for a follow-up',
		name: 'answer.judged',
		set: { judge: 'passed' }
	},
	{ sentence: 'Interviewer asked question 4', name: 'question.asked', set: { pick: 'passed' } },
	{
		sentence: 'All six questions answered, so the interview ends',
		name: 'guard.finish',
		set: { ask: 'passed' }
	},
	{ sentence: 'Scorer is scoring four criteria', name: 'scorer', set: { score: 'running' } },
	{
		sentence: 'One quote is not in the transcript, so the scorer tries again',
		name: 'evidence.failed',
		set: { score: 'retry', evidence: 'failed' }
	},
	{
		sentence: 'Scorer quoted a line that is really there',
		name: 'scorer.retry 2/3',
		set: { score: 'passed', evidence: 'running' }
	},
	{
		sentence: 'Every quote found in the transcript',
		name: 'evidence.passed',
		set: { evidence: 'passed' }
	},
	{
		sentence: 'Answers were mostly typed. Advisory, not scored',
		name: 'authenticity',
		set: { auth: 'passed' }
	},
	{
		sentence: 'Spoken English rated. Advisory, not scored',
		name: 'fluency',
		set: { english: 'passed' }
	},
	{ sentence: 'Waiting for your decision', name: 'recruiter_gate', set: { you: 'waiting' } },
	{ sentence: 'Run finished. Shortlist and reject stay with you', name: 'run.done', set: {} }
];

/** The event at which the scorer's retry has happened (the retry arc lights up from here). */
export const RETRY_EVENT = 8;

/** Every station's state after the first `n` events. */
export function statesAt(n: number): Record<string, StationState> {
	const states: Record<string, StationState> = Object.fromEntries(
		STATIONS.map((s) => [s.id, 'idle' as const])
	);
	for (const event of RUN_EVENTS.slice(0, n)) Object.assign(states, event.set);
	return states;
}

/** A cubic between two stations, with tangents along `axis` (horizontal on desktop). */
export function linePath(a: Point, b: Point, axis: 'x' | 'y'): string {
	if (axis === 'x') {
		const mid = (a.x + b.x) / 2;
		return `M${a.x} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`;
	}
	const mid = (a.y + b.y) / 2;
	return `M${a.x} ${a.y} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.y}`;
}
