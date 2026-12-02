import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { NODE_DESCRIPTIONS, PLAIN_NAMES } from '$lib/components/graph-copy';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import type { NodeId } from '$lib/server/api/types';
import { initialRunState, reduceRun } from '$lib/stores/graph';

vi.mock('$app/paths', () => ({ resolve: (route: string) => route }));
const { default: NodeDetail } = await import('./NodeDetail.svelte');

const snapshot = graphRunSnapshot(MOCK_RUN_ID);
if (!snapshot) throw new Error('fixture');
const run = reduceRun(initialRunState(snapshot), mockRunEvents[MOCK_RUN_ID] ?? []);
const detail = (id: NodeId) =>
	render(NodeDetail, {
		props: { node: run.nodes[id], pinned: false, applicationId: null, onfollow: () => {} }
	}).body;

describe('NodeDetail', () => {
	it('shows the plain name, the description and the mono "id · type · model" line', () => {
		const body = detail('interviewer');
		expect(body).toContain(PLAIN_NAMES.interviewer);
		expect(body).toContain(NODE_DESCRIPTIONS.interviewer);
		expect(body).toMatch(/<p class="font-mono[^"]*">interviewer · worker · [^<—]+<\/p>/);
	});

	it('says "no model" for code checks, and uses step wording', () => {
		const body = detail('plan_check');
		expect(body).toMatch(/plan_check · code · no model/);
		expect(body).toContain(NODE_DESCRIPTIONS.plan_check);
		expect(body).toContain('Select a step to pin it here.');
		expect(body.replace(/<[^>]*>/g, '')).not.toMatch(/\bnode\b/i);
	});
});
