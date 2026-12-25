import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Authenticity } from '$lib/server/api/types';
import AuthenticityCard from './AuthenticityCard.svelte';

const assessed_at = '2026-11-05T14:12:00Z';
const ADVISORY = 'Advisory only. It never changes a score or rejects anyone; you decide.';

const card = (authenticity: Authenticity | null) =>
	render(AuthenticityCard, { props: { authenticity, messages: [] } }).body;

describe('AuthenticityCard', () => {
	it('is a named region whose title is not a heading inside <summary>', () => {
		const body = card(null);
		expect(body).toMatch(/<section[^>]*aria-labelledby="authenticity-heading"/);
		const summary = body.match(/<summary[\s\S]*?<\/summary>/)?.[0] ?? '';
		expect(summary).toMatch(/id="authenticity-heading"[^>]*>Answer authenticity</);
		expect(summary).not.toMatch(/<h\d/);
	});

	it('is open, with the level in the row, reasons as text and the check time', () => {
		const body = card({
			level: 'likely',
			reasons: ['Two answers were pasted in full.', '<b>not html</b>'],
			assessed_at
		});
		expect(body).toMatch(/<details[^>]* open/);
		expect(body.match(/<summary[\s\S]*?<\/summary>/)?.[0]).toContain('Likely concern');
		expect(body).toContain('<li>Two answers were pasted in full.</li>');
		expect(body).toContain('&lt;b>not html&lt;/b>');
		expect(body).toContain(ADVISORY);
		expect(body).toContain('Checked Nov 5, 14:12.');
	});

	it('never colours a concern like an error, a warning or the score', () => {
		for (const level of ['likely', 'possible'] as const) {
			const body = card({ level, reasons: [], assessed_at });
			expect(body).not.toMatch(/danger|warning|highlight/);
			expect(body).not.toContain('<ul');
		}
	});

	it('renders no concern', () => {
		const none = card({ level: 'none', reasons: [], assessed_at });
		expect(none).toContain('No concern');
		expect(none).toContain('All answers were typed at a normal pace.');
	});

	it('renders null as "Not assessed" without a check time', () => {
		const body = card(null);
		expect(body).toContain('Not assessed');
		expect(body).toContain('The check did not run or did not finish.');
		expect(body).toContain(ADVISORY);
		expect(body).not.toContain('Checked');
	});
});
