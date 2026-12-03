import { describe, expect, it } from 'vitest';
import type { RunEvent } from '$lib/events';
import { mockRunEvents, MOCK_RUN_ID } from '$lib/mock';
import { NODE_IDS } from '$lib/stores/graph';
import {
	NODE_DESCRIPTIONS,
	NODE_KIND,
	PLAIN_NAMES,
	TAG_LABELS,
	edgeLabelWords,
	eventLines,
	graphScale
} from './graph-copy';

const base = { run_id: 'r', ts: '2026-12-02T09:14:00Z', attempt: 1 } as const;
const ev = (e: object, seq = 1) => ({ ...base, seq, ...e }) as RunEvent;
const cost = (usd: number) => `$${usd.toFixed(4)}`;

describe('plain step names', () => {
	it('names all ten ids', () => {
		expect(PLAIN_NAMES).toEqual({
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
		});
		for (const id of NODE_IDS) expect(NODE_DESCRIPTIONS[id]).toMatch(/\.$/);
	});

	it('tags each kind', () => {
		expect(TAG_LABELS[NODE_KIND.planner]).toBe('AI step');
		expect(TAG_LABELS[NODE_KIND.plan_check]).toBe('Code check');
		expect(TAG_LABELS[NODE_KIND.guard]).toBe('Code check');
		expect(TAG_LABELS[NODE_KIND.evidence_check]).toBe('Code check');
		expect(TAG_LABELS[NODE_KIND.fluency]).toBe('AI step');
		expect(TAG_LABELS[NODE_KIND.recruiter_gate]).toBe('Your step');
	});

	it('words edge labels', () => {
		expect(edgeLabelWords('follow_up · next_topic')).toBe('follow-up or next topic');
		expect(edgeLabelWords('next_topic')).toBe('next topic');
		expect(edgeLabelWords('retry')).toBe('retry');
	});
});

describe('graphScale', () => {
	it('is min(1, width / 1072)', () => {
		expect(graphScale(2000)).toBe(1);
		expect(graphScale(1072)).toBe(1);
		expect(graphScale(536)).toBe(0.5);
		expect(graphScale(0)).toBe(0);
	});
});

describe('eventLines', () => {
	const sentences = (events: object[]) =>
		eventLines(
			events.map((e, i) => ev(e, i + 1)),
			cost
		).map((l) => l.sentence);

	it('has a sentence for every event type', () => {
		expect(
			sentences([
				{ node_id: null, event: 'run.started', data: { nodes: [], edges: [] } },
				{ node_id: 'planner', event: 'node.started', data: {} },
				{ node_id: 'scorer', event: 'node.started', attempt: 2, data: {} },
				{ node_id: 'planner', event: 'node.completed', data: { output_summary: '4 topics' } },
				{ node_id: 'judge', event: 'node.failed', data: { error: 'timeout', will_retry: true } },
				{ node_id: 'judge', event: 'node.failed', data: { error: 'timeout', will_retry: false } },
				{ node_id: 'fluency', event: 'node.skipped', data: { reason: 'text interview' } },
				{ node_id: 'plan_check', event: 'check.passed', data: { check: 'plan_valid' } },
				{
					node_id: 'evidence_check',
					event: 'check.failed',
					data: { check: 'evidence', errors: [{ reason: 'quote not found' }] }
				},
				{
					node_id: 'scorer',
					event: 'loop.retry',
					attempt: 2,
					data: { attempt: 2, max_attempts: 3, reason: 'quote not found' }
				},
				{
					node_id: 'guard',
					event: 'edge.traversed',
					data: { from: 'guard', to: 'interviewer', label: 'follow_up' }
				},
				{ node_id: 'planner', event: 'topic.changed', data: { position: 2, title: 'Go' } },
				{ node_id: null, event: 'run.completed', data: { status: 'succeeded', cost_usd: 0.0213 } },
				{ node_id: null, event: 'run.failed', data: { error: 'boom' } }
			])
		).toEqual([
			'Run started',
			'Plan interview started',
			'Score answers started, attempt 2',
			'Plan interview finished: 4 topics',
			'Judge answer failed: timeout, trying again',
			'Judge answer failed: timeout, no tries left',
			'Spoken English skipped: text interview',
			'Check plan passed',
			'Check evidence failed: quote not found',
			'Score answers runs again, attempt 2 of 3',
			'Pick next step → Ask questions: follow-up',
			'Topic 2 started: Go',
			'Run finished · $0.0213',
			'Run failed: boom'
		]);
	});

	it('counts the questions per run, and names follow-ups and answers', () => {
		const msg = (role: string, kind: string) => ({
			node_id: 'interviewer',
			event: 'message.completed',
			data: { message: { role, kind } }
		});
		expect(
			sentences([
				msg('assistant', 'question'),
				msg('applicant', 'answer'),
				msg('assistant', 'follow_up'),
				msg('applicant', 'answer'),
				msg('assistant', 'question')
			])
		).toEqual([
			'Interviewer asked question 1',
			'Applicant answered',
			'Interviewer asked a follow-up',
			'Applicant answered',
			'Interviewer asked question 2'
		]);
	});

	it("restarts the question count at 1 for a new run's events", () => {
		const question = (run_id: string, seq: number) =>
			({
				...ev(
					{
						node_id: 'interviewer',
						event: 'message.completed',
						data: { message: { role: 'assistant', kind: 'question' } }
					},
					seq
				),
				run_id
			}) as RunEvent;
		const first = eventLines([question('run-a', 1), question('run-a', 2)], cost);
		expect(first.map((l) => l.sentence)).toEqual([
			'Interviewer asked question 1',
			'Interviewer asked question 2'
		]);
		const next = eventLines([question('run-b', 1), question('run-b', 2)], cost);
		expect(next.map((l) => l.sentence)).toEqual([
			'Interviewer asked question 1',
			'Interviewer asked question 2'
		]);
	});

	it('keeps the retry reason as a detail line and the raw name, node and seq', () => {
		const [line] = eventLines(
			[
				ev(
					{
						node_id: 'scorer',
						event: 'loop.retry',
						attempt: 2,
						data: { attempt: 2, max_attempts: 3, reason: 'quote not found' }
					},
					47
				)
			],
			cost
		);
		expect(line.detail).toBe('quote not found');
		expect(line.raw).toBe('loop.retry · scorer · attempt 2 · #47');
	});

	it('covers the whole mock run without a raw fallback', () => {
		const lines = eventLines(mockRunEvents[MOCK_RUN_ID], cost);
		expect(lines).toHaveLength(mockRunEvents[MOCK_RUN_ID].length);
		for (const l of lines) expect(l.sentence).not.toMatch(/undefined/);
	});
});
