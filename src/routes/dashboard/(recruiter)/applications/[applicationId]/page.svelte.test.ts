import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDialog } from '$lib/components/dialog-stub';
import { MOCK_APPLICATION_IDS, applications } from '$lib/server/api/fixtures';
import type { ApplicationDetail, ApplicationStatus } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
/** What each form passed to `use:enhance`, by its action. */
const submits = vi.hoisted(() => new Map<string | null, unknown>());
vi.mock('$app/forms', () => ({
	enhance: (form: HTMLFormElement, submit: unknown) => {
		submits.set(form.getAttribute('action'), submit);
		return {};
	}
}));
const nav = vi.hoisted(() => ({ invalidate: vi.fn(async () => {}) }));
vi.mock('$app/navigation', () => nav);

const { default: Page } = await import('./+page.svelte');

const base = applications.find((d) => d.application.id === MOCK_APPLICATION_IDS.review);
if (!base) throw new Error('review fixture missing');

let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	stubDialog();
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

	it('does not refresh while the decision dialog is open', async () => {
		const props = setup('review');
		button('Shortlist').click();
		await tick();
		flushSync();
		expect(document.querySelector('dialog')?.open).toBe(true);
		expect(document.activeElement).toBe(document.getElementById('decision-note'));

		// The scoring restarts under an open dialog: it keeps the page still.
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

describe('decision dialog', () => {
	it('offers Reload when the application moved on (409), which refreshes and closes', async () => {
		setup('review');
		button('Shortlist').click();
		await tick();
		flushSync();
		const dialog = document.querySelector('dialog')!;
		expect(dialog.open).toBe(true);
		const action = dialog.querySelector('form')!.getAttribute('action');
		const submit = submits.get(action) as () => (o: unknown) => Promise<void>;
		await submit()({
			result: { type: 'failure', status: 409, data: { decisionError: 'invalid_state' } },
			update: async () => {}
		});
		flushSync();
		expect(dialog.open).toBe(true);
		const reload = [...dialog.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Reload'
		);
		if (!reload) expect.unreachable('no Reload in the dialog');
		reload.click();
		await vi.advanceTimersByTimeAsync(0);
		expect(nav.invalidate).toHaveBeenCalledWith('app:application');
		expect(dialog.open).toBe(false);
	});
});

describe('review page jumps', () => {
	it('focuses and marks the answer until "Back to score" returns to the same quote', async () => {
		setup('review');
		const quotes = [...document.querySelectorAll<HTMLAnchorElement>('a[id^="quote-"]')];
		const link = quotes.at(-1)!;
		const row = link.closest('details')!;
		expect(row.open).toBe(false);
		const target = document.getElementById(link.getAttribute('href')!.slice(1))!;
		expect(target.dataset.pointed).toBeUndefined();

		link.click();
		await tick();
		flushSync();
		expect(target.dataset.pointed).toBe('');
		expect(document.activeElement).toBe(target);
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(target.dataset.pointed).toBe('');
		expect(tabState('Transcript')).toBe('true');

		button('Back to score').click();
		await tick();
		flushSync();
		expect(document.activeElement).toBe(link);
		expect(row.open).toBe(true);
		expect(tabState('Scores')).toBe('true');
		expect(target.dataset.pointed).toBeUndefined();
		expect(button('Back to score')).toBeUndefined();
	});

	it('keeps rows the recruiter opened when the data refreshes', async () => {
		const props = setup('review');
		const rows = [...document.querySelectorAll<HTMLDetailsElement>('details[id^="criterion-"]')];
		rows[0].open = false;
		rows[1].open = true;
		await tick();
		props.data = { detail: withStatus('review') };
		flushSync();
		expect(rows.map(({ open }) => open)).toEqual([false, true, false]);
	});
});

const tabState = (text: string) =>
	[...document.querySelectorAll('[role="tab"]')]
		.find((tab) => tab.textContent?.trim() === text)
		?.getAttribute('aria-selected');
