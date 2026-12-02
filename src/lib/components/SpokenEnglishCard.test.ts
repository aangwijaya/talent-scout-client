import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Fluency } from '$lib/server/api/types';
import SpokenEnglishCard from './SpokenEnglishCard.svelte';

const fluency: Fluency = {
	words_per_minute: 132.4,
	pause_ratio: 0.18,
	filler_rate: 0.03,
	transcript_confidence: 0.94,
	languages: ['en'],
	summary: 'Clear and steady. <b>not html</b>',
	spoken_answers: 5,
	typed_answers: 1,
	assessed_at: '2026-11-28T10:20:00Z'
};

const ADVISORY =
	"Notes how the applicant spoke. It doesn't change the scores and never rejects anyone.";

const card = (props: { fluency: Fluency | null }) => render(SpokenEnglishCard, { props }).body;

describe('SpokenEnglishCard', () => {
	it('renders the advisory chip, the summary as text, four metrics and the counts', () => {
		const body = card({ fluency });
		expect(body).toMatch(/<section[^>]*aria-labelledby="fluency-heading"/);
		expect(body).toContain('Spoken English');
		expect(body).toContain('Advisory');
		expect(body).toContain('Clear and steady. &lt;b>not html&lt;/b>');
		expect(body).not.toContain('<b>not html</b>');
		for (const [label, value] of [
			['Pace', '132 wpm'],
			['Pauses', '18%'],
			['Fillers', '3%'],
			['Clarity', '94%']
		]) {
			expect(body).toMatch(new RegExp(`>${label}</dt>\\s*<dd[^>]*>${value}</dd>`));
		}
		expect(body).toContain('5 spoken, 1 typed · English');
		expect(body).toContain(ADVISORY);
	});

	it('renders "Not available" when the check did not finish', () => {
		const body = card({ fluency: null });
		expect(body).toContain('Not available');
		expect(body).toContain(
			"The spoken English check didn't finish for this interview. The scores are unaffected."
		);
		expect(body).not.toContain('wpm');
	});

	it('opens with the ai-tint advisory strip as a <details> summary', () => {
		const body = card({ fluency });
		expect(body).toMatch(/<summary[^>]*bg-ai-tint/);
		expect(body).toContain('Advisory · doesn’t change the score');
	});
});
