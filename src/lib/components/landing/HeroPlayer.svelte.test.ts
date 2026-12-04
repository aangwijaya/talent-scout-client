import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HeroPlayer from './HeroPlayer.svelte';
import { HERO } from './hero';
import { HERO_MOUNTED } from '../../hero-ready';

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
	instance = mount(HeroPlayer, { target: document.body });
	flushSync();
}
const stage = () => document.querySelector<HTMLElement>('[data-stage]')!;
const frame = () => Number(stage().dataset.frame);

/** Every distinct frame seen while time runs, 20 ms at a time. */
function watch(ms: number) {
	const seen = [frame()];
	for (let t = 0; t < ms; t += 20) {
		vi.advanceTimersByTime(20);
		flushSync();
		if (seen.at(-1) !== frame()) seen.push(frame());
	}
	return seen;
}

describe('HeroPlayer in the browser', () => {
	it('starts from frame 0 and plays frames 1 to 6 in order, then stops', () => {
		setup();
		expect(stage().hasAttribute('data-ssr')).toBe(false);
		expect(watch(10_000)).toEqual([0, 1, 2, 3, 4, 5, 6]);
		expect(vi.getTimerCount()).toBe(0);
		expect(stage().querySelector('mark')?.textContent).toBe(HERO.quote);
	});

	it('types the answer out before the quote lights up', () => {
		setup();
		vi.advanceTimersByTime(2300 + 24 * 5);
		flushSync();
		expect(frame()).toBe(3);
		const typed = stage().querySelector('[data-answer]')!.textContent!.length;
		expect(typed).toBeGreaterThan(0);
		expect(typed).toBeLessThan(HERO.answer.length);
	});

	it('with reduced motion shows the final frame and starts no timer', () => {
		reduce = true;
		setup();
		expect(frame()).toBe(6);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('marks itself mounted on <html>', () => {
		document.documentElement.removeAttribute(HERO_MOUNTED);
		setup();
		expect(document.documentElement.hasAttribute(HERO_MOUNTED)).toBe(true);
	});

	it('with reduced motion renders no Replay', () => {
		reduce = true;
		setup();
		expect(document.querySelector('button[aria-label="Play the interview again"]')).toBeNull();
	});

	it('without reduced motion renders Replay', () => {
		setup();
		expect(document.querySelector('button[aria-label="Play the interview again"]')).not.toBeNull();
	});

	it('Replay restarts from frame 0', () => {
		setup();
		watch(10_000);
		document
			.querySelector<HTMLButtonElement>('button[aria-label="Play the interview again"]')!
			.click();
		flushSync();
		expect(watch(10_000)).toEqual([0, 1, 2, 3, 4, 5, 6]);
	});
});
