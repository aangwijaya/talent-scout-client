import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import BuiltTabs from './BuiltTabs.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup() {
	instance = mount(BuiltTabs, { target: document.body, props: { labelledby: 'built-title' } });
	flushSync();
}
const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const panel = () => document.querySelector<HTMLElement>('[role="tabpanel"]')!;
const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	flushSync();
};
const selected = () => tabs().findIndex((t) => t.getAttribute('aria-selected') === 'true');

describe('BuiltTabs', () => {
	it('is a tablist of four tabs with one tabpanel labelled by the selected tab', () => {
		setup();
		expect(document.querySelector('[role="tablist"]')?.getAttribute('aria-labelledby')).toBe(
			'built-title'
		);
		expect(tabs().map((t) => t.textContent?.trim())).toEqual([
			'Loop',
			'Graph',
			'Multi-agent',
			'Multi-model'
		]);
		expect(selected()).toBe(0);
		expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
		expect(panel().getAttribute('aria-labelledby')).toBe(tabs()[0].id);
		expect(tabs()[0].getAttribute('aria-controls')).toBe(panel().id);
		expect(panel().textContent).toContain('Produce, check, correct.');
	});

	it('moves with the arrow keys, wraps around, and Home/End jump', () => {
		setup();
		tabs()[0].focus();
		key(tabs()[0], 'ArrowRight');
		expect(selected()).toBe(1);
		expect(document.activeElement).toBe(tabs()[1]);
		expect(panel().textContent).toContain('Ten typed steps');
		key(tabs()[1], 'ArrowLeft');
		key(tabs()[0], 'ArrowLeft');
		expect(selected()).toBe(3);
		expect(panel().textContent).toContain('names its own model');
		key(tabs()[3], 'Home');
		expect(selected()).toBe(0);
		key(tabs()[0], 'End');
		expect(selected()).toBe(3);
	});

	it('selects a tab on click', () => {
		setup();
		tabs()[2].click();
		flushSync();
		expect(selected()).toBe(2);
		expect(panel().textContent).toContain('A Planner, an Interviewer, a Judge and a Scorer');
	});
});
