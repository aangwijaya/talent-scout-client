import { describe, expect, it } from 'vitest';
import { RUN_EVENTS, STATIONS, linePath, statesAt } from './run-line';

describe('run line data', () => {
	it('has ten stations and fourteen events', () => {
		expect(STATIONS.map((s) => s.name)).toEqual([
			'Plan interview',
			'Check plan',
			'Ask questions',
			'Judge answer',
			'Pick next step',
			'Score answers',
			'Check evidence',
			'Authenticity',
			'Spoken English',
			'Your decision'
		]);
		expect(RUN_EVENTS).toHaveLength(14);
		expect(RUN_EVENTS.map((e) => e.name)).toEqual([
			'planner',
			'plan.checked',
			'question.asked',
			'answer.judged',
			'question.asked',
			'guard.finish',
			'scorer',
			'evidence.failed',
			'scorer.retry 2/3',
			'evidence.passed',
			'authenticity',
			'fluency',
			'recruiter_gate',
			'run.done'
		]);
	});

	it('ends with every step passed and your decision waiting', () => {
		const end = statesAt(14);
		expect(STATIONS.map((s) => end[s.id])).toEqual([
			...Array(9).fill('passed'),
			'waiting'
		]);
	});

	it('starts idle, and shows the retry and failed check at event 8', () => {
		expect(Object.values(statesAt(0)).every((s) => s === 'idle')).toBe(true);
		const retry = statesAt(8);
		expect(retry.score).toBe('retry');
		expect(retry.evidence).toBe('failed');
		expect(retry.ask).toBe('passed');
		expect(statesAt(9).score).toBe('passed');
		expect(statesAt(9).evidence).toBe('running');
	});

	it('joins stations with horizontal tangents on desktop and vertical ones on phones', () => {
		expect(linePath({ x: 0, y: 0 }, { x: 100, y: 40 }, 'x')).toBe('M0 0 C50 0 50 40 100 40');
		expect(linePath({ x: 0, y: 0 }, { x: 10, y: 60 }, 'y')).toBe('M0 0 C0 30 10 30 10 60');
	});
});
