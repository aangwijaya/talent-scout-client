import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { NODE_DESCRIPTIONS } from '$lib/components/graph-copy';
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
		props: { node: run.nodes[id], applicationId: null }
	}).body;

describe('NodeDetail', () => {
	it('shows the description and the mono "id · type · model" line', () => {
		const body = detail('interviewer');
		expect(body).toContain(NODE_DESCRIPTIONS.interviewer);
		expect(body).toMatch(/<p class="font-mono[^"]*">interviewer · worker · [^<—]+<\/p>/);
	});

	it('says "no model" for code checks, and uses step wording', () => {
		const body = detail('plan_check');
		expect(body).toMatch(/plan_check · code · no model/);
		expect(body).toContain(NODE_DESCRIPTIONS.plan_check);
		expect(body.replace(/<[^>]*>/g, '')).not.toMatch(/\bnode\b/i);
	});

	it('shows every fact of a step with its label', () => {
		const body = render(NodeDetail, {
			props: {
				node: {
					...run.nodes.scorer,
					visual: 'failed',
					runs: 3,
					attempt: 2,
					maxAttempts: 4,
					durationMs: 2500,
					costUsd: 0.0123,
					tokensIn: 1234,
					tokensOut: 56,
					inputSummary: 'the transcript',
					outputSummary: 'four scores',
					error: 'llm_unavailable'
				},
				applicationId: null
			}
		}).body.replace(/<!--.*?-->/g, '');
		const facts = [...body.matchAll(/<dt[^>]*>([^<]*)<\/dt>\s*<dd[^>]*>([^<]*)<\/dd>/g)].map(
			([, label, value]) => [label, value.trim()]
		);
		expect(facts).toEqual([
			['Attempt', '2 of 4'],
			['Runs so far', '3'],
			['Duration', '2.50 s'],
			['Cost', '$0.01230'],
			['Tokens', '1,234 in · 56 out'],
			['Input', 'the transcript'],
			['Last output', 'four scores'],
			['Error', 'llm_unavailable']
		]);
	});

	describe('retry notice names the sender by reason (EVENTS.md §4 loop.retry)', () => {
		const retryText = (
			id: NodeId,
			reason: string,
			feedback: string,
			attempt: number,
			max: number
		) =>
			render(NodeDetail, {
				props: {
					node: {
						...run.nodes[id],
						visual: 'retry',
						retryReason: reason,
						retryFeedback: feedback,
						attempt,
						maxAttempts: max
					},
					applicationId: null
				}
			})
				.body.replace(/<[^>]*>/g, '')
				.replace(/\s+/g, ' ');

		it('invalid_plan: Check plan, with its feedback', () => {
			expect(retryText('planner', 'invalid_plan', 'topic 2 has no question', 2, 2)).toContain(
				'Check plan sent this step back: topic 2 has no question. Attempt 2 of 2 starts next.'
			);
		});

		it("quote_not_found: Check evidence, a quote isn't in the transcript", () => {
			expect(retryText('scorer', 'quote_not_found', 'q1 missing', 2, 3)).toContain(
				"Check evidence sent this step back: a quote isn't in the transcript. Attempt 2 of 3 starts next."
			);
		});

		it('llm_unavailable: the model did not answer and the applicant pressed Retry', () => {
			const text = retryText('planner', 'llm_unavailable', '', 3, 4);
			expect(text).toContain(
				"The AI model didn't answer, and the applicant pressed Retry. Attempt 3 of 4 starts next."
			);
			expect(text).not.toContain('sent this step back');
		});
	});
});
