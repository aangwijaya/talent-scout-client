import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDialog } from '../dialog-stub';
import SampleReplay from './SampleReplay.svelte';
import { SAMPLE, sampleLines, sampleSteps } from './sample-replay';

let phone = false;
let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	stubDialog();
	vi.stubGlobal('matchMedia', (media: string) => ({
		media,
		matches: phone && media.includes('max-width'),
		addEventListener() {},
		removeEventListener() {}
	}));
	Element.prototype.scrollIntoView = () => {};
});
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	phone = false;
	document.body.innerHTML = '';
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function setup() {
	instance = mount(SampleReplay, { target: document.body });
	flushSync();
}
const squash = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const text = () => squash(document.body.textContent);
const button = (name: string) =>
	[...document.querySelectorAll('button')].find(
		(b) => (b.getAttribute('aria-label') ?? squash(b.textContent)) === name
	)!;
async function press(name: string) {
	button(name).click();
	await tick();
	flushSync();
}
const slider = () => document.querySelector<HTMLInputElement>('input[type="range"]')!;
const current = () => document.querySelector('[aria-current="step"]');

describe('sample data', () => {
	it('has the fifteen approved events, on real step names', () => {
		expect(SAMPLE.map(({ step }) => step)).toEqual([
			'planner',
			'plan_check',
			'interviewer',
			'judge',
			'guard',
			'interviewer',
			'judge',
			'guard',
			'scorer',
			'evidence_check',
			'scorer',
			'evidence_check',
			'authenticity',
			'fluency',
			'recruiter_gate'
		]);
	});

	it('draws the retry at the mismatch and the skipped step after it', () => {
		const steps = sampleSteps(10);
		const status = (id: string) => steps.find((step) => step.id === id)?.status;
		expect(steps).toHaveLength(10);
		expect(status('evidence_check')).toBe('Mismatch');
		expect(status('scorer')).toBe('First score');
		expect(status('planner')).toBe('Passed');
		expect(status('recruiter_gate')).toBe('Idle');
		expect(sampleLines(10).find(({ state }) => state === 'latest')?.id).toBe(
			'scorer>evidence_check'
		);
		expect(sampleSteps(15).find(({ id }) => id === 'fluency')?.visual).toBe('skipped');
	});
});

describe('SampleReplay', () => {
	it('is named a sample and opens paused on the mismatch', () => {
		setup();
		expect(text()).toContain('Sample replay');
		expect(text()).toContain('Paused');
		expect(text()).toContain('Step 07');
		expect(text()).toContain('The quote didn’t match. Watch the retry.');
		expect(button('Play retry')).toBeDefined();
		expect(text()).toContain('Event 10 / 15');
		expect(document.querySelector('del')?.textContent).toBe('40 million records');
		expect(document.querySelector('mark')?.textContent).toBe('40 million rows');
		expect(current()?.getAttribute('data-step')).toBe('evidence_check');
		for (const prototype of ['Demo · Sample data', 'Applicant view', 'Full screen', 'Input method'])
			expect(text()).not.toContain(prototype);
	});

	it('steps, plays to the end and restarts', async () => {
		setup();
		await press('Next event');
		expect(text()).toContain('Event 11 / 15');
		await press('Previous event');
		await press('Previous event');
		expect(text()).toContain('Event 9 / 15');
		await press('Play');
		vi.advanceTimersByTime(4200);
		flushSync();
		expect(text()).toContain('Event 10 / 15');
		expect(button('Pause')).toBeDefined();
		vi.advanceTimersByTime(4200 * 10);
		flushSync();
		expect(text()).toContain('Event 15 / 15');
		expect(button('Next event').disabled).toBe(true);
		expect(button('Replay')).toBeDefined();
		await press('Restart');
		expect(text()).toContain('Event 1 / 15');
		expect(button('Previous event').disabled).toBe(true);
	});

	it('pauses when the tab is hidden', async () => {
		setup();
		await press('Play retry');
		vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(button('Play retry')).toBeDefined();
		vi.advanceTimersByTime(4200 * 3);
		flushSync();
		expect(text()).toContain('Event 10 / 15');
	});

	it('moves with the slider, which says where it is', () => {
		setup();
		expect(slider().getAttribute('aria-label')).toBe('Replay position');
		expect(slider().getAttribute('aria-valuetext')).toBe('Event 10 of 15, Check evidence');
		slider().value = '4';
		slider().dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(text()).toContain('Event 4 / 15');
	});

	it('selecting a step shows its newest event, and a new event follows again', () => {
		setup();
		document.querySelector<HTMLButtonElement>('[data-step="planner"]')!.click();
		flushSync();
		expect(text()).toContain('Selected step');
		expect(text()).toContain('This sample starts with a slow report page.');
		button('Next event').click();
		flushSync();
		expect(text()).toContain('Step 06');
	});

	it('"All events" lists every event; choosing one goes there, closes and returns focus', async () => {
		setup();
		button('All events').focus();
		await press('All events');
		const dialog = document.querySelector('dialog')!;
		expect(dialog.open).toBe(true);
		expect(document.activeElement).toBe(button('Close'));
		await press('History');
		const rows = [...dialog.querySelectorAll<HTMLButtonElement>('ol[data-events] button')];
		expect(rows).toHaveLength(15);
		expect(rows[9].getAttribute('aria-current')).toBe('step');
		rows[2].click();
		await tick();
		flushSync();
		expect(document.querySelector('dialog')).toBeNull();
		expect(text()).toContain('Event 3 / 15');
		expect(document.activeElement).toBe(button('All events'));
	});

	it.each([
		[6, 'guard>interviewer'],
		[11, 'evidence_check>scorer']
	] as const)('highlights only the return path at event %i', async (at, edge) => {
		setup();
		slider().value = String(at);
		slider().dispatchEvent(new Event('input', { bubbles: true }));
		await press('All events');
		const paths = document.querySelectorAll('[data-active-edge]');
		expect(paths).toHaveLength(1);
		expect(paths[0].getAttribute('data-active-edge')).toBe(edge);
	});

	describe('on phones', () => {
		const touch = (type: string, x: number, y: number) =>
			Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
				touches: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
				changedTouches: [{ clientX: x, clientY: y }]
			});

		it('shows previous, current and next step above one card, and swipes', () => {
			phone = true;
			setup();
			const film = document.querySelector('[data-film]')!;
			expect([...film.children].map((c) => squash(c.textContent))).toEqual([
				'06 Score answers First score',
				'07 Check evidence Mismatch',
				'06 Score answers Retry 2 of 3'
			]);
			const card = document.querySelector('[data-card]')!;
			const swipe = (dx: number, dy: number) => {
				card.dispatchEvent(touch('touchstart', 200, 200));
				const end = touch('touchend', 200 + dx, 200 + dy);
				card.dispatchEvent(end);
				flushSync();
				expect(end.defaultPrevented).toBe(false);
			};
			swipe(-90, 5);
			expect(text()).toContain('Event 11 / 15');
			swipe(90, 5);
			expect(text()).toContain('Event 10 / 15');
			swipe(-60, 200);
			expect(text()).toContain('Event 10 / 15');
		});

		it('"All events" also lists the steps, and a step filters the events', async () => {
			phone = true;
			setup();
			await press('All events');
			const steps = [...document.querySelectorAll<HTMLButtonElement>('ol[data-steps] button')];
			expect(steps).toHaveLength(10);
			steps[6].click();
			flushSync();
			expect(document.querySelectorAll('ol[data-events] button')).toHaveLength(2);
			expect(steps[6].getAttribute('aria-pressed')).toBe('true');
		});
	});
});
