import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({
	status: 500,
	error: { message: '' } as { message: string } | null
}));
vi.mock('$app/state', () => ({ page }));

const { default: ErrorPage } = await import('./+error.svelte');

let instance: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function render(status: number, message: string) {
	page.status = status;
	page.error = { message };
	instance = mount(ErrorPage, { target: document.body });
	flushSync();
	const retry = [...document.body.querySelectorAll('button')].find(
		(b) => b.textContent?.trim() === 'Try again'
	);
	return { body: document.body, retry };
}

describe('session error page', () => {
	it('offers "Try again" for a server error', () => {
		const { retry } = render(500, 'Internal Error');
		expect(retry).toBeDefined();
	});

	it.each([404, 410])('shows the message and no "Try again" for %i', (status) => {
		const { body, retry } = render(status, 'This session link is no longer valid.');
		expect(retry).toBeUndefined();
		expect(body.textContent).toContain('This session link is no longer valid.');
	});
});
