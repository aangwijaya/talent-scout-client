import Info from '@lucide/svelte/icons/info';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import AdvisoryCard from './AdvisoryCard.svelte';

/** A `(min-width: 1024px)` query whose width the test sets. */
function viewport(wide: boolean) {
	const query = {
		matches: wide,
		media: '(min-width: 1024px)',
		onchange: null as ((event: { matches: boolean }) => void) | null,
		listeners: new Set<(event: { matches: boolean }) => void>(),
		addEventListener: (_: string, fn: (event: { matches: boolean }) => void) =>
			query.listeners.add(fn),
		removeEventListener: (_: string, fn: (event: { matches: boolean }) => void) =>
			query.listeners.delete(fn)
	};
	window.matchMedia = (() => query) as never;
	return (next: boolean) => {
		query.matches = next;
		query.onchange?.({ matches: next });
		for (const fn of query.listeners) fn({ matches: next });
		flushSync();
	};
}

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup() {
	instance = mount(AdvisoryCard, {
		target: document.body,
		props: {
			icon: Info,
			title: 'How answers were given',
			headingId: 'advisory',
			short: 'Mostly typed',
			children: createRawSnippet(() => ({ render: () => '<p>Body</p>' }))
		}
	});
	flushSync();
	return document.querySelector('details')!;
}

describe('AdvisoryCard', () => {
	it('opens at 1024px and wider, and collapses below, as the viewport changes', () => {
		const resize = viewport(false);
		const details = setup();
		expect(details.open).toBe(false);
		resize(true);
		expect(details.open).toBe(true);
		resize(false);
		expect(details.open).toBe(false);
	});

	it('stops following the viewport once the recruiter toggles the card', () => {
		const resize = viewport(false);
		const details = setup();
		details.querySelector('summary')!.click();
		details.open = true;
		details.dispatchEvent(new Event('toggle'));
		flushSync();
		resize(true);
		resize(false);
		expect(details.open).toBe(true);
	});
});
