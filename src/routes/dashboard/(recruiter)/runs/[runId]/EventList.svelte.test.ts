import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import EventList from './EventList.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

const events = mockRunEvents[MOCK_RUN_ID] ?? [];
const rows = () => document.body.querySelectorAll('ol > li').length;
const showAll = () =>
	[...document.body.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Show all'));

describe('What happened on phones', () => {
	it('shows the 5 newest events, then "Show all N events" reveals every event in place', () => {
		expect(events.length).toBeGreaterThan(5);
		instance = mount(EventList, {
			target: document.body,
			props: { events, startedAt: null, onpick: () => {}, collapseTo: 5 }
		});
		flushSync();
		expect(rows()).toBe(5);
		const button = showAll();
		expect(button?.textContent?.trim()).toBe(`Show all ${events.length} events`);
		button?.click();
		flushSync();
		expect(rows()).toBe(events.length);
		expect(showAll()).toBeUndefined();
		expect(document.querySelector('ol')?.className).not.toContain('overflow-y-auto');
	});

	it('collapsed, lists the newest 5 events, newest first', () => {
		const picked: number[] = [];
		instance = mount(EventList, {
			target: document.body,
			props: {
				events,
				startedAt: null,
				onpick: (_event: unknown, index: number) => picked.push(index),
				collapseTo: 5
			}
		});
		flushSync();
		for (const row of document.body.querySelectorAll<HTMLButtonElement>('ol > li > button'))
			row.click();
		const n = events.length;
		expect(picked).toEqual([n - 1, n - 2, n - 3, n - 4, n - 5]);
	});
});
