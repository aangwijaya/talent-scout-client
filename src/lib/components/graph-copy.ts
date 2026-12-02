import type { RunEvent } from '$lib/events';
import type { NodeId } from '$lib/server/api/types';
import { CANVAS_WIDTH } from './graph-layout';

/** The plain step names used everywhere on the graph run page (nodes, detail, events, announcer). */
export const PLAIN_NAMES: Record<NodeId, string> = {
	planner: 'Plan interview',
	plan_check: 'Check plan',
	interviewer: 'Ask questions',
	judge: 'Judge answer',
	guard: 'Pick next step',
	scorer: 'Score answers',
	evidence_check: 'Check evidence',
	authenticity: 'Check authenticity',
	fluency: 'Spoken English',
	recruiter_gate: 'Your decision'
};

export type StepKind = 'ai' | 'code' | 'human';

export const NODE_KIND: Record<NodeId, StepKind> = {
	planner: 'ai',
	plan_check: 'code',
	interviewer: 'ai',
	judge: 'ai',
	guard: 'code',
	scorer: 'ai',
	evidence_check: 'code',
	authenticity: 'ai',
	fluency: 'ai',
	recruiter_gate: 'human'
};

export const TAG_LABELS: Record<StepKind, string> = {
	ai: 'AI step',
	code: 'Code check',
	human: 'Your step'
};

/** Tag colors (DESIGN.md §3 Graph node): fill + border + text for the node tag, text only in lists. */
export const TAG_STYLES: Record<StepKind, { tag: string; text: string }> = {
	ai: { tag: 'bg-ai-tint border-ai text-ai-text', text: 'text-ai-text' },
	code: { tag: 'bg-card border-line-strong text-muted', text: 'text-muted' },
	human: { tag: 'bg-wash border-brand-strong text-brand-strong', text: 'text-brand-strong' }
};

export const NODE_DESCRIPTIONS: Record<NodeId, string> = {
	planner:
		'Turns the job description, criteria and CV into 3–5 interview topics with a first question each.',
	plan_check: 'Checks the plan has 3–5 topics and covers every criterion.',
	interviewer: 'Asks one question at a time from the plan, and a follow-up when an answer is thin.',
	judge: 'Decides whether the last answer says enough, or needs a follow-up.',
	guard: 'Picks what comes next: a follow-up, the next topic, or the end of the interview.',
	scorer: 'Rates each criterion from 1 to 5 and quotes the answer it based the score on.',
	evidence_check: "Checks every quote the scorer used really appears in the applicant's answers.",
	authenticity: 'Looks at how the answers were given: typed, pasted or spoken. Advisory only.',
	fluency: 'Rates spoken English in voice interviews; skipped in text interviews. Advisory only.',
	recruiter_gate: 'You decide here: shortlist or reject, on the application review page.'
};

/** The run order of the phone Steps list. */
export const RUN_ORDER: readonly NodeId[] = [
	'planner',
	'plan_check',
	'interviewer',
	'judge',
	'guard',
	'scorer',
	'evidence_check',
	'authenticity',
	'fluency',
	'recruiter_gate'
];

/** `follow_up · next_topic` → `follow-up or next topic`. */
export const edgeLabelWords = (label: string) =>
	label
		.split(' · ')
		.map((part) => part.replaceAll('_', ' ').replace('follow up', 'follow-up'))
		.join(' or ');

/** The graph scales down to fit its column, never above 100%. */
export const graphScale = (width: number) => Math.min(1, width / CANVAS_WIDTH);

export type EventLine = { sentence: string; detail: string | null; raw: string };

const name = (id: NodeId) => PLAIN_NAMES[id];

/**
 * One plain sentence per event, with the raw event name, node id and seq below it.
 * Takes the run's events from the start, so "question N" counts per run.
 */
export function eventLines(
	events: readonly RunEvent[],
	formatRunCost: (usd: number) => string
): EventLine[] {
	let questions = 0;
	return events.map((event) => {
		let detail: string | null = null;
		const sentence = (() => {
			switch (event.event) {
				case 'run.started':
					return 'Run started';
				case 'node.started':
					return (event.attempt ?? 1) > 1
						? `${name(event.node_id)} started, attempt ${event.attempt}`
						: `${name(event.node_id)} started`;
				case 'node.completed':
					return `${name(event.node_id)} finished: ${event.data.output_summary}`;
				case 'node.failed':
					return `${name(event.node_id)} failed: ${event.data.error}, ${event.data.will_retry ? 'trying again' : 'no tries left'}`;
				case 'node.skipped':
					return `${name(event.node_id)} skipped: ${event.data.reason}`;
				case 'check.passed':
					return `${name(event.node_id)} passed`;
				case 'check.failed':
					return `${name(event.node_id)} failed: ${event.data.errors.map(({ reason }) => reason).join(', ')}`;
				case 'loop.retry':
					detail = event.data.reason;
					return `${name(event.node_id)} runs again, attempt ${event.data.attempt} of ${event.data.max_attempts}`;
				case 'edge.traversed':
					return `${name(event.data.from)} → ${name(event.data.to)}: ${edgeLabelWords(event.data.label)}`;
				case 'topic.changed':
					return `Topic ${event.data.position} started: ${event.data.title}`;
				case 'message.completed': {
					const { role, kind } = event.data.message;
					if (role === 'applicant') return 'Applicant answered';
					if (kind === 'follow_up') return 'Interviewer asked a follow-up';
					if (kind === 'opening') return 'Interviewer opened the interview';
					if (kind === 'closing') return 'Interviewer closed the interview';
					questions += 1;
					return `Interviewer asked question ${questions}`;
				}
				case 'run.completed':
					return `Run finished · ${formatRunCost(event.data.cost_usd)}`;
				case 'run.failed':
					return `Run failed: ${event.data.error}`;
			}
		})();
		const raw = [
			event.event,
			event.node_id,
			event.event === 'node.started' ? `attempt ${event.attempt ?? 1}` : null,
			event.event === 'loop.retry' ? `attempt ${event.data.attempt}` : null,
			`#${event.seq}`
		]
			.filter(Boolean)
			.join(' · ');
		return { sentence, detail, raw };
	});
}
