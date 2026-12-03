import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import JobDescription from './JobDescription.svelte';

const scrollIntoView = vi.fn();

beforeAll(() => {
	// jsdom has no ResizeObserver; the length estimate decides whether the body collapses.
	class Observer {
		observe() {}
		disconnect() {}
	}
	vi.stubGlobal('ResizeObserver', Observer);
	vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
	Element.prototype.scrollIntoView = scrollIntoView;
});

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	scrollIntoView.mockReset();
	history.replaceState(null, '', '/');
	document.body.innerHTML = '';
});

const LONG = ['## Role', '## Skills', '## How to apply']
	.map((heading) => `${heading}\n\n${'Filler text for the description. '.repeat(20)}\n`)
	.join('\n');

function setup() {
	instance = mount(JobDescription, { target: document.body, props: { source: LONG, toc: true } });
	flushSync();
}

const tocLink = (name: string) =>
	[...document.querySelectorAll('nav a')].find((a) => a.textContent?.trim() === name)!;
const hrefOf = (name: string) => tocLink(name).getAttribute('href')!;
const targetOf = (name: string) => document.getElementById(hrefOf(name).slice(1));
const toggle = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;

function click(el: Element, init: MouseEventInit = {}) {
	const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
	el.dispatchEvent(event);
	return event;
}

describe('JobDescription heading links', () => {
	it('expand a collapsed description, then scroll smoothly', async () => {
		setup();
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
		const event = click(tocLink('How to apply'));
		expect(event.defaultPrevented).toBe(true);
		await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
		expect(toggle().getAttribute('aria-expanded')).toBe('true');
		expect(scrollIntoView.mock.contexts[0]).toBe(targetOf('How to apply'));
		expect(scrollIntoView.mock.calls[0][0]).toMatchObject({ behavior: 'smooth' });
		expect(location.hash).toBe(hrefOf('How to apply'));
	});

	it('scroll smoothly when the description is already expanded', async () => {
		setup();
		toggle().click();
		flushSync();
		expect(toggle().getAttribute('aria-expanded')).toBe('true');
		const event = click(tocLink('Skills'));
		expect(event.defaultPrevented).toBe(true);
		await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
		expect(scrollIntoView.mock.contexts[0]).toBe(targetOf('Skills'));
		expect(scrollIntoView.mock.calls[0][0]).toMatchObject({ behavior: 'smooth' });
		expect(location.hash).toBe(hrefOf('Skills'));
	});

	it('leave a Ctrl-click to the browser', () => {
		setup();
		const event = click(tocLink('Skills'), { ctrlKey: true });
		expect(event.defaultPrevented).toBe(false);
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
	});
});
