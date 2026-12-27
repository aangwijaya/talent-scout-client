import { describe, expect, it } from 'vitest';
import {
	MOCK_NODE_FAILED_RUN_ID,
	MOCK_PLANNER_FAILED_RUN_ID,
	MOCK_RUN_ID,
	mockRunEvents
} from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import type { NodeId } from '$lib/server/api/types';
import { initialRunState, reduceRun } from '$lib/stores/graph';
import { eventLines } from './graph-copy';
import { momentEdges, neighbours, runMoments, swipeStep } from './graph-replay';
import { formatCost } from './review';

const events = mockRunEvents[MOCK_RUN_ID];

describe('runMoments', () => {
	it('maps only recorded transitions and preserves distinct labels on the same path', () => {
		const transition = events.find(
			(e) => e.event === 'edge.traversed' && e.data.label === 'follow_up'
		);
		if (transition?.event !== 'edge.traversed') expect.unreachable();
		const moments = runMoments(
			[
				transition,
				transition,
				{ ...transition, data: { ...transition.data, label: 'next_topic' } }
			],
			null
		);
		expect(momentEdges(moments)).toEqual([
			{
				id: 'guard>interviewer',
				from: 'guard',
				to: 'interviewer',
				labels: ['follow_up', 'next_topic']
			}
		]);
	});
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

	it.each(Object.keys(mockRunEvents))('names the step the graph shows as current (%s)', (id) => {
		const snapshot = graphRunSnapshot(id);
		if (!snapshot) expect.unreachable('the run fixture');
		const run = mockRunEvents[id];
		const moments = runMoments(run, null);
		run.forEach((event, i) => {
			if (event.event === 'run.failed') return;
			const { activeNodeId } = reduceRun(initialRunState(snapshot), run.slice(0, i + 1));
			expect(moments[i].step, `event ${i + 1}`).toBe(activeNodeId ?? 'planner');
		});
	});

	it.each<[string, NodeId, NodeId, NodeId]>([
		[MOCK_PLANNER_FAILED_RUN_ID, 'planner', 'plan_check', 'interviewer'],
		[MOCK_NODE_FAILED_RUN_ID, 'guard', 'scorer', 'evidence_check']
	])('ends a failed run at the step that failed (%s)', (id, before, failed, after) => {
		const run = mockRunEvents[id];
		const moments = runMoments(run, null);
		expect(moments.at(-1)?.step).toBe(failed);
		// The skipped events before it keep their own step.
		const skipped = run.flatMap((event, i) => (event.event === 'node.skipped' ? [i] : []));
		expect(skipped.length).toBeGreaterThan(0);
		for (const i of skipped) expect(moments[i].step).toBe(run[i].node_id);
		const around = neighbours(moments, run.length, failed);
		expect(around.map((moment) => moment?.step)).toEqual([before, after]);
	});
});

describe('neighbours', () => {
	const moments = (['planner', 'planner', 'plan_check', 'plan_check', 'interviewer'] as const).map(
		(step) => ({ step, title: step })
	);
	it('finds the nearest other step on each side', () => {
		expect(neighbours(moments, 3, 'plan_check')).toEqual([moments[1], moments[4]]);
		expect(neighbours(moments, 1, 'planner')).toEqual([null, moments[2]]);
		expect(neighbours(moments, 5, 'interviewer')).toEqual([moments[3], null]);
	});
	it('looks around the shown step when that is not the step of the event', () => {
		expect(neighbours(moments, 5, 'planner')).toEqual([null, moments[2]]);
		expect(neighbours(moments, 1, 'plan_check')).toEqual([moments[1], moments[4]]);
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
