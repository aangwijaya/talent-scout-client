import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RunLine from './RunLine.svelte';
import { RUN_EVENTS } from './run-line';

let reduce = false;
let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('matchMedia', (media: string) => ({ matches: reduce, media }));
});
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	reduce = false;
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
});

function setup() {
	instance = mount(RunLine, { target: document.body });
	flushSync();
}
const squash = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const live = () => document.querySelector('[aria-live="polite"]')!;
const count = () => squash(document.querySelector('[data-count]')?.textContent);
const button = (name: string) =>
	[...document.querySelectorAll('button')].find((b) => squash(b.textContent) === name);
const tick = (ms: number) => {
	vi.advanceTimersByTime(ms);
	flushSync();
};
const status = (id: string) =>
	document
		.querySelector(`[data-line="desktop"] [data-station="${id}"]`)
		?.getAttribute('data-state');

describe('RunLine', () => {
	it('loads at the end of the run with every station in its final state', () => {
		setup();
		expect(count()).toBe('14/14');
		expect(squash(live().textContent)).toContain(
			'Run finished. Shortlist and reject stay with you'
		);
		for (const id of [
			'plan',
			'check',
			'ask',
			'judge',
			'pick',
			'score',
			'evidence',
			'auth',
			'english'
		])
			expect(status(id), id).toBe('passed');
		expect(status('you')).toBe('waiting');
		const text = squash(document.querySelector('[data-line="desktop"]')?.textContent);
		expect(text).toContain('Passed');
		expect(text).toContain('Your turn');
		expect(button('Replay')).toBeDefined();
	});

	it('Play walks the 14 events in order and stops at the end', () => {
		setup();
		button('Replay')!.click();
		flushSync();
		const sentences = [squash(live().textContent)];
		for (let i = 0; i < 20; i++) {
			tick(1150);
			const now = squash(live().textContent);
			if (now !== sentences.at(-1)) sentences.push(now);
		}
		expect(sentences.map((s) => RUN_EVENTS.findIndex((e) => s.startsWith(e.sentence)))).toEqual([
			...Array(14).keys()
		]);
		expect(count()).toBe('14/14');
		expect(vi.getTimerCount()).toBe(0);
		expect(button('Replay')).toBeDefined();
	});

	it('Pause stops, Step advances by one, Resume carries on', () => {
		setup();
		button('Replay')!.click();
		flushSync();
		tick(1150 * 2);
		expect(count()).toBe('3/14');
		button('Pause')!.click();
		flushSync();
		tick(5000);
		expect(count()).toBe('3/14');
		button('Step')!.click();
		flushSync();
		expect(count()).toBe('4/14');
		expect(squash(live().textContent)).toContain(RUN_EVENTS[3].sentence);
		tick(5000);
		expect(count()).toBe('4/14');
		button('Resume')!.click();
		flushSync();
		tick(1150);
		expect(count()).toBe('5/14');
	});

	it('steps every 1.8 s with reduced motion', () => {
		reduce = true;
		setup();
		button('Replay')!.click();
		flushSync();
		tick(1150);
		expect(count()).toBe('1/14');
		tick(700);
		expect(count()).toBe('2/14');
	});

	it('hides the drawing and lists the ten steps with their type for screen readers', () => {
		setup();
		for (const el of document.querySelectorAll('[data-line]'))
			expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
		const items = [...document.querySelectorAll('ol.sr-only li')].map((li) =>
			squash(li.textContent)
		);
		expect(items).toHaveLength(10);
		expect(items[0]).toBe('Plan interview, AI step');
		expect(items[1]).toBe('Check plan, code check');
		expect(items[9]).toBe('Your decision, your step');
		expect(live().closest('[aria-hidden="true"]')).toBeNull();
	});
});
