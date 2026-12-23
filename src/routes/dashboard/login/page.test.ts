import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: Page } = await import('./+page.svelte');

const PRODUCT =
	'Applicants chat with an AI screener for about 15 minutes. You review the transcript, scores with evidence quotes, and the agent graph as it runs, then decide who moves forward.';

const page = (data: Record<string, unknown>) =>
	render(Page, { props: { data, form: null, params: {} } as never }).body;

describe('sign in page', () => {
	it('shows the product line above the card without demo mode', () => {
		const body = page({ demoPassword: null, sessionEnded: false });
		expect(body).toContain(PRODUCT);
		expect(body.indexOf(PRODUCT)).toBeLessThan(body.indexOf('<h1'));
		expect(body).not.toContain('Demo access');
	});

	it('labels the password input, with a 44px show button inside the shared input', () => {
		const body = page({ demoPassword: null, sessionEnded: false });
		const id = body.match(/<label for="([^"]+)"[^>]*>Password<\/label>/)?.[1];
		expect(id).toBeTruthy();
		const input = body.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? '';
		expect(input).toContain('type="password"');
		expect(input).toMatch(/class="[^"]*h-12/);
		expect(body).toMatch(/<button[^>]*aria-label="Show password"[^>]*w-11/);
	});

	it('shows the demo password in a ticket before the field only in demo mode', () => {
		const body = page({ demoPassword: 'demo-pass', sessionEnded: false });
		expect(body).toMatch(
			/role="status"[^>]*bg-lilac-mist[\s\S]*Demo access[\s\S]*demo-pass[\s\S]*<input/
		);
		expect(body).toContain('aria-label="Copy demo password"');
	});
});
