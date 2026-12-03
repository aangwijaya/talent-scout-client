import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NODE_DESCRIPTIONS, PLAIN_NAMES, RUN_ORDER } from '$lib/components/graph-copy';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import type { NodeId, NodeType } from '$lib/server/api/types';
import { initialRunState, reduceRun } from '$lib/stores/graph';

vi.mock('$app/paths', () => ({ resolve: (route: string) => route }));

const { default: StepList } = await import('./StepList.svelte');

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

const TYPES: Record<NodeId, NodeType> = {
	planner: 'splitter',
	plan_check: 'code',
	interviewer: 'worker',
	judge: 'gate',
	guard: 'code',
	scorer: 'worker',
	evidence_check: 'code',
	authenticity: 'worker',
	fluency: 'worker',
	recruiter_gate: 'human_gate'
};

function setup() {
	const snapshot = graphRunSnapshot(MOCK_RUN_ID);
	if (!snapshot) throw new Error('fixture');
	// The mock replays were recorded before fluency, so they have fewer nodes; today's graph has ten.
	const nodes = RUN_ORDER.map((id) => ({ ...snapshot.nodes[0], id, type: TYPES[id] }));
	const run = reduceRun(
		initialRunState({ ...snapshot, nodes }),
		(mockRunEvents[MOCK_RUN_ID] ?? []).filter((e) => e.event !== 'run.started')
	);
	instance = mount(StepList, { target: document.body, props: { run, applicationId: null } });
	flushSync();
	return [...document.body.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')];
}

describe('phone Steps list', () => {
	it('has ten rows in run order, each named with its kind and status, at least 56px', () => {
		const rows = setup();
		expect(rows).toHaveLength(10);
		RUN_ORDER.forEach((id, i) => {
			const label = rows[i].getAttribute('aria-label') ?? '';
			expect(label).toContain(PLAIN_NAMES[id]);
			expect(label).toMatch(/AI step|Code check|Your step/);
			expect(label).toMatch(/Idle|Running|Passed|Failed|Skipped|Retry|Your review|attempt/i);
			expect(rows[i].className).toContain('min-h-14');
		});
		expect(rows.every((r) => r.getAttribute('aria-expanded') === 'false')).toBe(true);
	});

	it('expands a row into its step detail, and collapses it again', () => {
		const rows = setup();
		expect(document.body.textContent).not.toContain(NODE_DESCRIPTIONS.scorer);
		const scorer = rows[RUN_ORDER.indexOf('scorer')];
		scorer.click();
		flushSync();
		expect(scorer.getAttribute('aria-expanded')).toBe('true');
		const panel = document.getElementById(scorer.getAttribute('aria-controls') ?? '');
		expect(panel?.textContent).toContain(NODE_DESCRIPTIONS.scorer);
		expect(panel?.textContent).toContain('scorer · worker');
		scorer.click();
		flushSync();
		expect(scorer.getAttribute('aria-expanded')).toBe('false');
		expect(document.body.textContent).not.toContain(NODE_DESCRIPTIONS.scorer);
	});

	// K-R5: aria-controls must never point at a panel that is not in the DOM.
	it('points aria-controls only at a panel that exists', () => {
		const rows = setup();
		const dangling = () =>
			rows.filter((r) => {
				const id = r.getAttribute('aria-controls');
				return id !== null && document.getElementById(id) === null;
			});
		expect(dangling()).toEqual([]);
		const scorer = rows[RUN_ORDER.indexOf('scorer')];
		scorer.click();
		flushSync();
		expect(scorer.getAttribute('aria-controls')).toBe('step-scorer');
		expect(dangling()).toEqual([]);
		scorer.click();
		flushSync();
		expect(dangling()).toEqual([]);
	});

	// The page calls this when a phone user taps an event: the pinned step must be visible.
	it('reveals a step from an event: expands its row and moves focus to it', () => {
		const rows = setup();
		rows[RUN_ORDER.indexOf('planner')].click();
		flushSync();
		const reveal = (instance as { reveal?: (id: NodeId) => void } | undefined)?.reveal;
		expect(reveal).toBeTypeOf('function');
		reveal?.('evidence_check');
		flushSync();
		const row = rows[RUN_ORDER.indexOf('evidence_check')];
		expect(row.getAttribute('aria-expanded')).toBe('true');
		expect(document.activeElement).toBe(row);
		expect(rows[RUN_ORDER.indexOf('planner')].getAttribute('aria-expanded')).toBe('false');
		expect(document.body.textContent).toContain(NODE_DESCRIPTIONS.evidence_check);
	});
});
