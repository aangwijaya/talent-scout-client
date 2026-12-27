import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
	MOCK_NODE_FAILED_RUN_ID,
	MOCK_PLANNER_RETRY_RUN_ID,
	MOCK_RUN_ID,
	mockRunEvents
} from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import type { NodeId } from '$lib/server/api/types';
import { initialRunState, reduceRun, type RunState } from '$lib/stores/graph';
import GraphView from './GraphView.svelte';
import { runLines, runSteps } from './graph-replay';

function runAt(runId: string, count?: number): RunState {
	const snapshot = graphRunSnapshot(runId);
	if (!snapshot) expect.unreachable();
	return reduceRun(initialRunState(snapshot), mockRunEvents[runId].slice(0, count));
}

function draw(run: RunState, selected: NodeId | null = null) {
	return render(GraphView, {
		props: {
			steps: runSteps(run),
			lines: runLines(run),
			current: run.activeNodeId,
			selected,
			onselect: () => {}
		}
	}).body;
}

/** The step's button, from its opening tag to its end. */
const step = (body: string, id: NodeId) =>
	body.match(new RegExp(`<button[^>]*data-step="${id}"[\\s\\S]*?</button>`))?.[0] ?? '';
const attribute = (html: string, name: string) => html.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const numbers = (body: string) => [...body.matchAll(/data-number[^>]*>(\d+)</g)].map(([, n]) => n);
const count = (runId: string, find: (event: (typeof mockRunEvents)[string][number]) => boolean) =>
	mockRunEvents[runId].findIndex(find) + 1;

describe('GraphView', () => {
	it('numbers the ten steps in run order, with a shape per kind', () => {
		// The recorded run is a text interview from before Spoken English, so that step is added here.
		const run = runAt(MOCK_RUN_ID);
		const fluency = { ...run.nodes.authenticity, id: 'fluency' as const };
		const body = draw({ ...run, nodes: { ...run.nodes, fluency } });
		expect(numbers(body)).toEqual(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
		expect(attribute(step(body, 'planner'), 'data-shape')).toBe('ai');
		expect(attribute(step(body, 'plan_check'), 'data-shape')).toBe('code');
		expect(attribute(step(body, 'recruiter_gate'), 'data-shape')).toBe('human');
		expect(attribute(step(body, 'authenticity'), 'aria-label')).toBe(
			'Step 08 Check authenticity Passed, AI step'
		);
		expect(body).toContain('follow-up or next topic');
	});

	it('shows only the steps an older run has, without gaps in the numbers', () => {
		const run = runAt(MOCK_RUN_ID);
		const nodes = { ...run.nodes } as Partial<RunState['nodes']>;
		delete nodes.authenticity;
		delete nodes.fluency;
		const body = draw({ ...run, nodes: nodes as RunState['nodes'] });
		expect(numbers(body)).toEqual(['01', '02', '03', '04', '05', '06', '07', '08']);
		expect(step(body, 'recruiter_gate')).toContain('>08<');
		expect(body).not.toContain('Check authenticity');
		expect(body).not.toContain('Spoken English');
	});

	it('names every state in words and marks the current step', () => {
		const running = draw(
			runAt(
				MOCK_RUN_ID,
				count(MOCK_RUN_ID, (e) => e.event === 'node.started')
			)
		);
		expect(step(running, 'planner')).toContain('aria-current="step"');
		expect(step(running, 'planner')).toContain('Running');
		expect(step(running, 'judge')).toContain('Idle');
		expect(step(running, 'judge')).not.toContain('aria-current');

		const failed = draw(runAt(MOCK_NODE_FAILED_RUN_ID));
		expect(failed).toContain('data-state="failed"');
		expect(failed).toContain('Failed');
		expect(failed).toContain('data-state="skipped"');
		expect(failed).toContain('Skipped');
		expect(step(draw(runAt(MOCK_RUN_ID)), 'recruiter_gate')).toContain('Your review');
	});

	it('writes the status word under every step', () => {
		const run = runAt(MOCK_NODE_FAILED_RUN_ID);
		const body = draw(run);
		const steps = runSteps(run);
		expect(new Set(steps.map(({ status }) => status)).size).toBeGreaterThan(1);
		for (const { id, status } of steps) {
			// The drawn text only: the `aria-label` names the status too.
			const words = [...step(body, id).matchAll(/>([^<]+)</g)].map(([, text]) => text.trim());
			expect(words.filter(Boolean).at(-1), id).toBe(status);
		}
	});

	it('draws taken, latest and retry lines differently', () => {
		const loop = count(
			MOCK_PLANNER_RETRY_RUN_ID,
			(e) => e.event === 'edge.traversed' && e.data.from === 'planner' && e.data.to === 'planner'
		);
		const body = draw(runAt(MOCK_PLANNER_RETRY_RUN_ID, loop));
		expect(attribute(step(body, 'planner'), 'aria-label')).toBe(
			'Step 01 Plan interview Retry 3/4, AI step, attempt 3'
		);
		const line = (id: string) =>
			body.match(new RegExp(`<path[^>]*data-edge="${id.replace('>', '(?:>|&gt;)')}"[^>]*>`))?.[0] ??
			'';
		expect(line('planner>planner')).toContain('data-state="latest"');
		expect(line('planner>planner')).toContain('data-retry="true"');
		expect(line('evidence_check>scorer')).toContain('data-state="idle"');
		expect(line('evidence_check>scorer')).toContain('data-retry="true"');
		const end = draw(runAt(MOCK_RUN_ID));
		expect(end).toContain('data-state="taken"');
		// Drawn last, so no other line covers it.
		const paths = [...end.matchAll(/<path[^>]*data-edge="[^"]*"[^>]*>/g)].map(([tag]) => tag);
		expect(paths.filter((tag) => tag.includes('data-state="latest"'))).toEqual([paths.at(-1)]);
	});

	it('marks the selected step as pressed', () => {
		const body = draw(runAt(MOCK_RUN_ID), 'judge');
		expect(step(body, 'judge')).toContain('aria-pressed="true"');
		expect(step(body, 'scorer')).toContain('aria-pressed="false"');
	});
});
