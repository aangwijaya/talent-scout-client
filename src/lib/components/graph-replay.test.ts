import { describe, expect, it } from 'vitest';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { eventLines } from './graph-copy';
import { neighbours, runMoments, swipeStep } from './graph-replay';
import { formatCost } from './review';

const events = mockRunEvents[MOCK_RUN_ID];

describe('runMoments', () => {
	it('gives every event in order its sentence, raw name, time and step', () => {
		const moments = runMoments(events, events[0].ts);
		expect(moments).toHaveLength(events.length);
		const lines = eventLines(events, formatCost);
		expect(moments.map(({ title }) => title)).toEqual(lines.map(({ sentence }) => sentence));
		expect(moments.map(({ raw }) => raw)).toEqual(lines.map(({ raw }) => raw));
		expect(moments[0].time).toBe('+0:00');
		events.forEach((event, i) => {
			if (event.node_id) expect(moments[i].step).toBe(event.node_id);
		});
	});
});

describe('neighbours', () => {
	const moments = (['planner', 'planner', 'plan_check', 'plan_check', 'interviewer'] as const).map(
		(step) => ({ step, title: step })
	);
	it('finds the nearest other step on each side', () => {
		expect(neighbours(moments, 2)).toEqual([moments[1], moments[4]]);
		expect(neighbours(moments, 0)).toEqual([null, moments[2]]);
		expect(neighbours(moments, 4)).toEqual([moments[3], null]);
	});
});

describe('swipeStep', () => {
	it('turns a clear sideways swipe into a step, and leaves scrolling alone', () => {
		expect(swipeStep(-80, 10)).toBe(1);
		expect(swipeStep(80, -10)).toBe(-1);
		expect(swipeStep(-40, 0)).toBe(0);
		expect(swipeStep(-80, 70)).toBe(0);
		expect(swipeStep(5, 300)).toBe(0);
	});
});
