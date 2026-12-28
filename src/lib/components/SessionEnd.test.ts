import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { FinishReason } from '$lib/server/api/types';
import SessionEnd from './SessionEnd.svelte';

const end = (reason: FinishReason) =>
	render(SessionEnd, { props: { reason, jobTitle: 'Backend Engineer' } }).body.replaceAll(
		'&#39;',
		"'"
	);
const items = (body: string) =>
	[...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]*>/g, '').trim());
const NEXT = [
	"A person reads your answers. The AI doesn't make the decision.",
	'The recruiter contacts you about the next step.',
	'You can close this page now.'
];

describe('SessionEnd', () => {
	it.each(['completed', 'question_limit', 'abandoned'] as const)(
		'%s: says the interview is complete, with the job title and the three next steps',
		(reason) => {
			const body = end(reason);
			expect(body).toMatch(/<h1[^>]*>\s*Interview complete\s*<\/h1>/);
			expect(body).toContain('Backend Engineer');
			expect(body).toContain('Your screening is complete.');
			expect(body).toMatch(/<h2[^>]*>What happens next<\/h2>/);
			expect(items(body)).toEqual(NEXT);
		}
	);

	it('says that time ran out and the answers so far were sent', () => {
		const body = end('time_limit');
		expect(body).toMatch(/<h1[^>]*>\s*Time's up\s*<\/h1>/);
		expect(body).toContain('The answers you gave so far were sent.');
		expect(body).not.toContain('Your screening is complete');
		expect(items(body)).toEqual(NEXT);
	});

	it('keeps its own text for a failed session, without next steps', () => {
		const body = end('failed');
		expect(body).toMatch(/<h1[^>]*>\s*We could not finish your screening\s*<\/h1>/);
		expect(body).toContain('Something went wrong on our side, not yours.');
		expect(body).toContain('Your recruiter can send you a new interview link.');
		expect(body).not.toContain('<li');
	});
});
