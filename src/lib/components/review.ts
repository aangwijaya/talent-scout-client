import type {
	ApplicationStatus,
	Message,
	RubricCriterion,
	Score,
	SessionStatus,
	SessionSummary,
	Topic
} from '$lib/server/api/types';
import { sessionLabel } from './format';

const MAX_ATTEMPTS = 3;
const MINUTE_MS = 60_000;

export type Segment = { text: string; quoted: boolean };

/** Splits `content` into plain and quoted runs; every occurrence of every quote is marked. */
export function highlight(content: string, quotes: readonly string[]): Segment[] {
	const ranges: [number, number][] = [];
	for (const quote of quotes) {
		if (!quote) continue;
		for (let at = content.indexOf(quote); at !== -1; at = content.indexOf(quote, at + 1)) {
			ranges.push([at, at + quote.length]);
		}
	}
	ranges.sort((a, b) => a[0] - b[0]);

	const segments: Segment[] = [];
	let cursor = 0;
	for (const [start, end] of ranges) {
		if (end <= cursor) continue;
		if (start > cursor) segments.push({ text: content.slice(cursor, start), quoted: false });
		const from = Math.max(start, cursor);
		const last = segments.at(-1);
		if (last?.quoted && from === cursor) last.text += content.slice(from, end);
		else segments.push({ text: content.slice(from, end), quoted: true });
		cursor = end;
	}
	if (cursor < content.length) segments.push({ text: content.slice(cursor), quoted: false });
	return segments;
}

export function evidenceByMessage(scores: readonly Score[]): Map<string, string[]> {
	const map = new Map<string, string[]>();
	for (const { evidence } of scores) {
		for (const { message_id, quote } of evidence) {
			map.set(message_id, [...(map.get(message_id) ?? []), quote]);
		}
	}
	return map;
}

export function attemptsText({ status, attempts }: Score): string {
	if (status === 'needs_manual') return `gave up after ${attempts} attempts`;
	return attempts <= 1
		? 'scored on the first attempt'
		: `scored on attempt ${attempts} of ${MAX_ATTEMPTS}`;
}

const kindLabels: Record<Message['kind'], string> = {
	opening: 'Opening',
	question: 'Question',
	follow_up: 'Follow-up',
	answer: 'Answer',
	closing: 'Closing'
};

export function firstName(name: string): string {
	return name.trim().split(/\s+/)[0];
}

/** Who wrote a message, and for the AI what kind of message it is. */
export function speakerLabel(
	message: Message,
	applicantName: string
): { name: string; kind: string | null } {
	if (message.role === 'applicant') return { name: applicantName, kind: null };
	if (message.role === 'system') return { name: 'System', kind: null };
	return { name: 'AI interviewer', kind: kindLabels[message.kind] };
}

/** "Answer 2" counts the applicant's answers only: message id to 1-based position. */
export function answerNumbers(messages: readonly Message[]): Map<string, number> {
	const answers = messages.filter(({ role }) => role === 'applicant');
	return new Map(answers.map(({ id }, index) => [id, index + 1]));
}

export type TopicGroup<M extends Message = Message> = { topic: Topic | null; messages: M[] };

/** Groups consecutive messages by topic, in transcript order. */
export function groupByTopic<M extends Message>(
	messages: readonly M[],
	topics: readonly Topic[]
): TopicGroup<M>[] {
	const byId = new Map(topics.map((topic) => [topic.id, topic]));
	const groups: (TopicGroup<M> & { id: string | null })[] = [];
	for (const message of messages) {
		const last = groups.at(-1);
		if (last && last.id === message.topic_id) last.messages.push(message);
		else
			groups.push({
				id: message.topic_id,
				topic: (message.topic_id && byId.get(message.topic_id)) || null,
				messages: [message]
			});
	}
	return groups.map(({ topic, messages }) => ({ topic, messages }));
}

function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}

/** The session's facts for the header; `minutes` is `null` until it has ended. */
export function sessionFacts(session: SessionSummary | null) {
	if (!session) return null;
	const { started_at, ended_at } = session;
	const ms = started_at && ended_at ? Date.parse(ended_at) - Date.parse(started_at) : null;
	return {
		status: session.finish_reason === 'failed' ? 'Failed' : sessionLabel(session.status),
		questions: plural(session.question_count, 'question', 'questions'),
		minutes: ms === null ? null : `${Math.max(0, Math.round(ms / MINUTE_MS))} min`
	};
}

export function formatCost(usd: number): string {
	return `$${usd.toFixed(4)}`;
}

const WEIGHTS: Record<number, string> = { 1: 'Low', 2: 'Normal', 3: 'High' };

export function weightLabel(weight: number): string {
	const word = WEIGHTS[weight];
	return `${word ? `${word} weight` : 'Weight'} ×${weight}`;
}

/**
 * The overall score written out from the real scores and weights, or `null` when there is none
 * or when the written-out result would not match the server's.
 */
export function scoreCalculation(
	rubric: readonly RubricCriterion[],
	scores: readonly Score[],
	overall: number | null
) {
	if (overall === null) return null;
	const byKey = new Map(scores.map((score) => [score.rubric_key, score]));
	const rated: { score: number; weight: number }[] = [];
	const excluded: string[] = [];
	for (const { key, label, weight } of rubric) {
		const found = byKey.get(key);
		if (found?.status === 'valid' && found.score !== null) {
			rated.push({ score: found.score, weight });
		} else excluded.push(label);
	}
	const weights = rated.reduce((sum, { weight }) => sum + weight, 0);
	if (weights === 0) return null;
	const value = rated.reduce((sum, { score, weight }) => sum + score * weight, 0) / weights;
	// The server rounds to two decimals.
	if (Math.abs(value - overall) > 0.005 + 1e-9) return null;

	const terms = rated.map(({ score, weight }) => `${score} × ${weight}`).join(' + ');
	const exact = (digits: number) => Math.abs(value - Number(value.toFixed(digits))) < 1e-9;
	const result = exact(2)
		? `= ${value.toFixed(2)}`
		: `${exact(3) ? '=' : '≈'} ${value.toFixed(3)}, rounded to ${overall.toFixed(2)}`;
	return { value, excluded, formula: `(${terms}) ÷ ${weights} ${result}` };
}

/** The interview or the scoring is still running, so the page refreshes itself. */
export function isLive(status: ApplicationStatus): boolean {
	return status === 'in_session' || status === 'scoring';
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** Past times only: a time after `now` (the page clock is older than the event) is "just now". */
export function relativeTime(iso: string, now: number): string {
	const minutes = Math.round((Date.parse(iso) - now) / MINUTE_MS);
	if (minutes > -1) return 'just now';
	if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
	return relative.format(Math.round(hours / 24), 'day');
}

export function minutesSince(iso: string, now: number): number {
	return Math.max(0, Math.round((now - Date.parse(iso)) / MINUTE_MS));
}

export function canDecide(status: ApplicationStatus): boolean {
	return status === 'review' || status === 'shortlisted' || status === 'rejected';
}

export function canGetInvite(status: ApplicationStatus, session: SessionStatus | null): boolean {
	return status === 'failed' || session === 'invited';
}
