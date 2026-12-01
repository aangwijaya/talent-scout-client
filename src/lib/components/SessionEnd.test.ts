import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import SessionEnd from './SessionEnd.svelte';

const end = (failed: boolean) =>
	render(SessionEnd, { props: { failed } }).body.replaceAll('&#39;', "'");

describe('SessionEnd', () => {
	it('thanks the applicant and lists the three next steps', () => {
		const body = end(false);
		expect(body).toMatch(/<h2[^>]*>\s*Thank you\s*<\/h2>/);
		expect(body).toContain('bg-success-tint');
		const items = [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) =>
			m[1].replace(/<[^>]*>/g, '').trim()
		);
		expect(items).toEqual([
			"A person reads your answers. The AI doesn't make the decision.",
			'The recruiter contacts you about the next step.',
			'You can close this page now.'
		]);
	});

	it('shows the failed copy with a danger-tint icon and no next steps', () => {
		const body = end(true);
		expect(body).toContain('We could not finish your screening');
		expect(body).toContain('bg-danger-tint');
		expect(body).not.toContain('<li');
	});
});
