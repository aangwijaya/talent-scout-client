import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';

vi.mock('@xyflow/svelte/dist/base.css', () => ({}));
vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/dashboard/runs/x') } }));

const { default: Page } = await import('./+page.svelte');

let phone = false;
let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0);
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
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
	document.body.innerHTML = '';
	phone = false;
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

/** The complete mock run, opened while it is still running, so its events arrive gradually. */
function openRunning() {
	const snapshot = graphRunSnapshot(MOCK_RUN_ID);
	if (!snapshot) expect.unreachable('the run fixture');
	instance = mount(Page, {
		target: document.body,
		props: {
			data: { run: { ...snapshot, status: 'running' }, stream: null, from: null },
			params: { runId: MOCK_RUN_ID }
		} as never
	});
	flushSync();
}

const radio = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) =>
		b.textContent?.includes(label)
	)!;

describe('graph run page in the DOM', () => {
	it('switches to Replay at the last event when a live run ends, and makes Replay the tab stop', () => {
		openRunning();
		expect(radio('Live').getAttribute('aria-checked')).toBe('true');

		vi.advanceTimersByTime(10 * 60_000);
		flushSync();

		const total = mockRunEvents[MOCK_RUN_ID]?.length ?? 0;
		expect(radio('Live').disabled).toBe(true);
		expect(radio('Replay').getAttribute('aria-checked')).toBe('true');
		expect(radio('Replay').tabIndex).toBe(0);
		expect(radio('Live').tabIndex).toBe(-1);
		const slider = document.querySelector<HTMLInputElement>('#replay-position');
		expect(slider?.value).toBe(String(total));
	});

	it('shows the start time in mono in the meta line', () => {
		openRunning();
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		const mono = [...document.querySelectorAll('header .font-mono')].map((s) => s.textContent);
		expect(mono).toContainEqual(expect.stringMatching(/\d{4}, \d{2}:\d{2} UTC$/));
	});

	it('hides the phone Overview graph from assistive tech', () => {
		phone = true;
		openRunning();
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();

		const overview = document.querySelector('[aria-labelledby="overview-title"]');
		// The GraphView root: the overview card's heading row, then the graph's own wrapper.
		const graph = overview?.querySelector<HTMLElement>(':scope > div.mt-2 > :first-child');
		if (!graph) expect.unreachable('the Overview graph');
		expect(graph.getAttribute('aria-hidden')).toBe('true');
		// jsdom has no `inert` property, so Svelte sets it as a plain property instead of the attribute.
		expect(graph.hasAttribute('inert') || graph.inert === true).toBe(true);
		expect(overview?.querySelector('[role="region"]')).toBeNull();
	});
});
