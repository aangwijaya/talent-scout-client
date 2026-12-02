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

const card = (weight: number, score: Score | undefined) =>
	render(ScoreCard, { props: { criterion: criterion(weight), score, onjump: () => {} } }).body;

describe('ScoreCard', () => {
	it.each([
		[1, 'Low weight'],
		[2, 'Normal weight'],
		[3, 'High weight']
	])('words weight %i as "%s"', (weight, word) => {
		expect(card(weight, valid)).toContain(word);
	});

	it('shows the score, a 5-segment bar and the evidence quote', () => {
		const body = card(2, valid);
		expect(body).toContain('4/5');
		expect(body.match(/bg-brand\b/g)).toHaveLength(4);
		expect(body).toContain('bg-highlight');
		expect(body).toContain('I owned the rollout');
		expect(body).toContain('Jump to message →');
	});

	it('needs_manual: a warning border, a dash, the badge and one sentence', () => {
		const body = card(2, { ...valid, score: null, evidence: [], status: 'needs_manual' });
		expect(body).toMatch(/<article[^>]*border-warning/);
		expect(body).toContain('>—<');
		expect(body).toContain('Needs your review');
		expect(body).toContain(
			'The scorer couldn’t find enough in the answers to rate this. Read the transcript and decide yourself.'
		);
		expect(body).not.toContain('/5');
	});
});
