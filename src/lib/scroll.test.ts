// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followHashLink, hashLink, scrollToElement } from './scroll';

let reduce = false;
const scrollIntoView = vi.fn();

beforeEach(() => {
	reduce = false;
	vi.stubGlobal('matchMedia', (media: string) => ({
		matches: media === '(prefers-reduced-motion: reduce)' && reduce,
		media
	}));
	Element.prototype.scrollIntoView = scrollIntoView;
	history.replaceState(null, '', '/');
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	scrollIntoView.mockReset();
	document.body.innerHTML = '';
});

function section(id = 'built') {
	document.body.innerHTML = `<a href="#${id}">Go</a><section id="${id}"><h2>Title</h2><input /></section>`;
	return {
		link: document.querySelector('a')!,
		target: document.getElementById(id)!
	};
}

describe('scrollToElement', () => {
	it('scrolls smoothly to the start by default', () => {
		const { target } = section();
		scrollToElement(target);
		expect(scrollIntoView).toHaveBeenCalledOnce();
		expect(scrollIntoView.mock.contexts[0]).toBe(target);
		expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
	});

	it('jumps without motion under reduced motion, and passes block through', () => {
		reduce = true;
		const { target } = section();
		scrollToElement(target, { block: 'center' });
		expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'center' });
	});

	it('focuses an unfocusable target without scrolling, adding tabindex -1', () => {
		const { target } = section();
		const focus = vi.spyOn(target, 'focus');
		scrollToElement(target, { focus: true });
		expect(target.getAttribute('tabindex')).toBe('-1');
		expect(focus).toHaveBeenCalledWith({ preventScroll: true });
		expect(document.activeElement).toBe(target);
	});

	it('keeps the tabindex of a target that is already focusable', () => {
		const { target } = section();
		const input = target.querySelector('input')!;
		scrollToElement(input, { focus: true });
		expect(input.hasAttribute('tabindex')).toBe(false);
		expect(document.activeElement).toBe(input);
	});

	it('can focus another element than the one it scrolls to', () => {
		const { target } = section();
		const input = target.querySelector('input')!;
		scrollToElement(target, { focus: input });
		expect(scrollIntoView.mock.contexts[0]).toBe(target);
		expect(document.activeElement).toBe(input);
		expect(target.hasAttribute('tabindex')).toBe(false);
	});

	it('does not move focus unless asked', () => {
		const { target } = section();
		scrollToElement(target);
		expect(document.activeElement).toBe(document.body);
	});

	it('replaces the hash without adding a history entry', () => {
		const { target } = section();
		const push = vi.spyOn(history, 'pushState');
		const replace = vi.spyOn(history, 'replaceState');
		const before = history.length;
		scrollToElement(target, { hash: true });
		expect(location.hash).toBe('#built');
		expect(replace).toHaveBeenCalledOnce();
		expect(push).not.toHaveBeenCalled();
		expect(history.length).toBe(before);
	});
});

function click(link: HTMLAnchorElement, init: MouseEventInit = {}) {
	const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
	link.dispatchEvent(event);
	return event;
}

describe('followHashLink', () => {
	function wire(link: HTMLAnchorElement, options?: Parameters<typeof followHashLink>[1]) {
		const handled: boolean[] = [];
		link.addEventListener('click', (event) => handled.push(followHashLink(event, options)));
		return handled;
	}

	it('takes over a plain left click on a same-page link', () => {
		const { link, target } = section();
		const handled = wire(link, { focus: true, hash: true });
		const event = click(link);
		expect(handled).toEqual([true]);
		expect(event.defaultPrevented).toBe(true);
		expect(scrollIntoView.mock.contexts[0]).toBe(target);
		expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
		expect(document.activeElement).toBe(target);
		expect(location.hash).toBe('#built');
	});

	it.each([
		['Ctrl', { ctrlKey: true }],
		['Meta', { metaKey: true }],
		['Shift', { shiftKey: true }],
		['Alt', { altKey: true }],
		['middle button', { button: 1 }]
	])('leaves a %s click to the browser', (_name, init) => {
		const { link } = section();
		const handled = wire(link);
		const event = click(link, init);
		expect(handled).toEqual([false]);
		expect(event.defaultPrevented).toBe(false);
		expect(scrollIntoView).not.toHaveBeenCalled();
	});

	it('leaves a link whose target does not exist to the browser', () => {
		const { link } = section();
		link.setAttribute('href', '#missing');
		const handled = wire(link);
		const event = click(link);
		expect(handled).toEqual([false]);
		expect(event.defaultPrevented).toBe(false);
		expect(scrollIntoView).not.toHaveBeenCalled();
	});

	it('leaves a link to another page to the browser', () => {
		const { link } = section();
		link.setAttribute('href', '/other#built');
		const handled = wire(link);
		const event = click(link);
		expect(handled).toEqual([false]);
		expect(event.defaultPrevented).toBe(false);
	});

	it('leaves a click another handler already prevented', () => {
		const { link } = section();
		link.addEventListener('click', (event) => event.preventDefault());
		const handled = wire(link);
		click(link);
		expect(handled).toEqual([false]);
		expect(scrollIntoView).not.toHaveBeenCalled();
	});
});

describe('hashLink attachment', () => {
	it('handles clicks while attached, and stops when detached', () => {
		const { link } = section();
		const detach = hashLink({ hash: true })(link);
		expect(click(link).defaultPrevented).toBe(true);
		expect(location.hash).toBe('#built');
		detach?.();
		expect(click(link).defaultPrevented).toBe(false);
	});
});
