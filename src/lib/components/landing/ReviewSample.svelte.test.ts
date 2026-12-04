import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ReviewSample from './ReviewSample.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup() {
	instance = mount(ReviewSample, { target: document.body, props: { titleId: 'review-title' } });
	flushSync();
}
const squash = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const criterion = (name: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].find((b) =>
		squash(b.textContent).startsWith(name)
	)!;
const marks = () => [...document.querySelectorAll('mark')].map((m) => squash(m.textContent));
const pick = (name: string) => {
	criterion(name).click();
	flushSync();
};

describe('ReviewSample', () => {
	it('makes each criterion a toggle button, Communication picked first', () => {
		setup();
		const buttons = [...document.querySelectorAll('button[aria-pressed]')];
		expect(buttons).toHaveLength(3);
		expect(criterion('Communication').getAttribute('aria-pressed')).toBe('true');
		expect(criterion('Testing').getAttribute('aria-pressed')).toBe('false');
		expect(document.getElementById('review-title')?.tagName).toBe('H2');
	});

	it('highlights the picked quote in the transcript', () => {
		setup();
		expect(marks()).toEqual([
			'I wrote a one-page postmortem the same day and walked support through it'
		]);
		pick('Testing');
		expect(criterion('Testing').getAttribute('aria-pressed')).toBe('true');
		expect(criterion('Communication').getAttribute('aria-pressed')).toBe('false');
		expect(marks()).toEqual([
			'We added a load test with production-sized data to CI, so a missing index now fails the build.'
		]);
		pick('Communication');
		expect(marks()).toHaveLength(1);
		expect(marks()[0]).toContain('one-page postmortem');
	});

	it('Ownership highlights no quote and shows the needs-review state', () => {
		setup();
		pick('Ownership');
		expect(criterion('Ownership').getAttribute('aria-pressed')).toBe('true');
		expect(marks()).toEqual([]);
		expect(squash(document.querySelector('[data-picked-note]')?.textContent)).toBe(
			'Needs your review: no line in the transcript backs a score.'
		);
		expect(squash(criterion('Ownership').textContent)).toContain(
			'Needs your review: no quote backs it'
		);
	});
});
