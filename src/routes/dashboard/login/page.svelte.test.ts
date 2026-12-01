import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: Page } = await import('./+page.svelte');

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

describe('sign in page in the DOM', () => {
	it('shows and hides the password with the eye button, both ways', () => {
		instance = mount(Page, {
			target: document.body,
			props: { data: { demoPassword: null, sessionEnded: false }, form: null, params: {} } as never
		});
		flushSync();
		const input = document.querySelector<HTMLInputElement>('input[name="password"]')!;
		const toggle = document.querySelector<HTMLButtonElement>('button[type="button"]')!;
		const state = () => [toggle.getAttribute('aria-label'), input.type];

		expect(state()).toEqual(['Show password', 'password']);
		toggle.click();
		flushSync();
		expect(state()).toEqual(['Hide password', 'text']);
		toggle.click();
		flushSync();
		expect(state()).toEqual(['Show password', 'password']);
	});
});
