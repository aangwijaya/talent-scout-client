import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_APPLICATION_IDS, applications } from '$lib/server/api/fixtures';
import type { ApplicationDetail, ApplicationStatus } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
vi.mock('$app/forms', () => ({ enhance: () => ({}) }));
const nav = vi.hoisted(() => ({ invalidate: vi.fn(async () => {}) }));
vi.mock('$app/navigation', () => nav);

const { default: Page } = await import('./+page.svelte');

const base = applications.find((d) => d.application.id === MOCK_APPLICATION_IDS.review);
if (!base) throw new Error('review fixture missing');

let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	nav.invalidate.mockClear();
	window.matchMedia = ((query: string) => ({ matches: false, media: query })) as never;
	Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
	vi.useRealTimers();
});

function withStatus(status: ApplicationStatus): ApplicationDetail {
	return { ...base!, application: { ...base!.application, status } };
}

function setup(status: ApplicationStatus) {
	const props = $state({
		data: { detail: withStatus(status) },
		form: null,
		params: { applicationId: base!.application.id }
	});
	instance = mount(Page, { target: document.body, props: props as never });
	flushSync();
	return props;
}

const button = (text: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

describe('review page auto-refresh', () => {
	it("invalidates 'app:application' every 15 s while scoring, and stops at review", () => {
		const props = setup('scoring');
		vi.advanceTimersByTime(15_000);
		expect(nav.invalidate).toHaveBeenCalledTimes(1);
		expect(nav.invalidate).toHaveBeenLastCalledWith('app:application');
		vi.advanceTimersByTime(15_000);
		expect(nav.invalidate).toHaveBeenCalledTimes(2);

		props.data = { detail: withStatus('review') };
		flushSync();
		vi.advanceTimersByTime(60_000);
		expect(nav.invalidate).toHaveBeenCalledTimes(2);
	});

	it('does not refresh while the decision panel is open', async () => {
		const props = setup('review');
		button('Shortlist').click();
		await tick();
		flushSync();
		expect(document.getElementById('decision-note')).not.toBeNull();

		// The scoring restarts under an open panel: the panel keeps the page still.
		props.data = { detail: withStatus('scoring') };
		flushSync();
		vi.advanceTimersByTime(45_000);
		expect(nav.invalidate).not.toHaveBeenCalled();

		button('Cancel').click();
		await tick();
		flushSync();
		vi.advanceTimersByTime(15_000);
		expect(nav.invalidate).toHaveBeenCalledTimes(1);
	});

	it('stops on unmount', () => {
		setup('in_session');
		unmount(instance!);
		instance = undefined;
		vi.advanceTimersByTime(60_000);
		expect(nav.invalidate).not.toHaveBeenCalled();
	});
});

describe('review page jump to message', () => {
	it('flashes the target in highlight with a warning outline, focuses it, and clears after 2 s', async () => {
		setup('review');
		const link = [...document.querySelectorAll('a')].find((a) =>
			a.textContent?.includes('Jump to message')
		)!;
		const target = document.getElementById(link.getAttribute('href')!.slice(1))!;
		expect(target.classList).not.toContain('outline-warning');

		link.click();
		await tick();
		flushSync();
		expect(target.classList).toContain('bg-highlight!');
		expect(target.classList).toContain('outline-warning');
		expect(document.activeElement).toBe(target);

		vi.advanceTimersByTime(1_999);
		flushSync();
		expect(target.classList).toContain('outline-warning');
		vi.advanceTimersByTime(1);
		flushSync();
		expect(target.classList).not.toContain('outline-warning');
		expect(target.classList).not.toContain('bg-highlight!');
	});
});
