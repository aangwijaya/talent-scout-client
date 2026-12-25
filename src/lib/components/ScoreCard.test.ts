import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { RubricCriterion, Score } from '$lib/server/api/types';
import ScoreCard from './ScoreCard.svelte';

const criterion = (weight: number): RubricCriterion => ({
	key: 'ownership',
	label: 'Ownership',
	description: 'Owns outcomes.',
	weight
});

const valid: Score = {
	rubric_key: 'ownership',
	score: 4,
	rationale: 'Clear examples.',
	evidence: [{ message_id: 'm1', quote: 'I owned the rollout' }],
	status: 'valid',
	attempts: 1
};

const card = (weight: number, score: Score | undefined, open = false) =>
	render(ScoreCard, {
		props: {
			criterion: criterion(weight),
			score,
			open,
			answerNumbers: new Map([['m1', 2]]),
			onjump: () => {}
		}
	}).body;

describe('ScoreCard', () => {
	it.each([
		[1, 'Low weight ×1'],
		[2, 'Normal weight ×2'],
		[3, 'High weight ×3']
	])('words weight %i as "%s"', (weight, word) => {
		expect(card(weight, valid)).toContain(word);
	});

	it('is one native row: the label and score in the summary, the rest inside', () => {
		const body = card(2, valid);
		expect(body).toMatch(/<details[^>]*id="criterion-ownership"/);
		const [summary, rest] = body.split('</summary>');
		expect(summary).toContain('Ownership');
		expect(summary).toContain('4 / 5');
		expect(summary).not.toContain('Clear examples.');
		expect(rest).toContain('Clear examples.');
		expect(rest.match(/bg-swiss-stroke/g)).toHaveLength(4);
		expect(rest.match(/data-segment/g)).toHaveLength(5);
	});

	it('is open only when asked', () => {
		expect(card(2, valid)).not.toMatch(/<details[^>]* open/);
		expect(card(2, valid, true)).toMatch(/<details[^>]* open/);
	});

	it('links each quote to its answer by number, with an id to come back to', () => {
		const body = card(2, valid);
		expect(body).toMatch(/<a[^>]*href="#m1"/);
		expect(body).toContain('id="quote-ownership-0"');
		expect(body).toContain('I owned the rollout');
		expect(body).toContain('Jump to answer 2');
	});

	it('says "Needs review" and why when the scorer could not rate it', () => {
		for (const score of [
			{ ...valid, score: null, evidence: [], status: 'needs_manual' as const },
			undefined
		]) {
			const body = card(2, score);
			const [summary, rest] = body.split('</summary>');
			expect(summary).toContain('Needs review');
			expect(summary).toContain('bg-swiss-highlight');
			expect(rest).toContain('The scorer couldn’t find enough in the answers to rate this.');
			expect(rest).toContain('Normal weight ×2');
			expect(body).not.toContain('/ 5');
			expect(body).not.toContain('data-segment');
		}
	});
});
