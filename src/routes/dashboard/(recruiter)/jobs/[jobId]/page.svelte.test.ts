import { flushSync, mount, unmount } from 'svelte';
import { fromStore, writable } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationSummary, Job } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
const nav = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => nav);
vi.mock('$app/state', () => ({
	navigating: { to: null },
	page: {
		route: { id: '/dashboard/(recruiter)/jobs/[jobId]' },
		get url() {
			return queueUrl.current;
		}
	}
}));

const initialUrl = new URL('http://app.test/dashboard/jobs/job-1');
const queueUrl = fromStore(writable(initialUrl));

const { default: Page } = await import('./+page.svelte');
const { countByStatus } = await import('./applicants');

const job = {
	id: 'job-1',
	title: 'Senior Frontend Engineer',
	status: 'open',
	apply_url: 'https://talentscout-id.vercel.app/apply/job-1',
	application_count: 2,
	spoken_english_required: false,
	description: 'About the role',
	rubric: []
} as unknown as Job;

const app = (id: string, name: string, score: number | null, created_at: string) =>
	({
		id,
		job_id: 'job-1',
		name,
		email: `${id}@example.com`,
		status: 'review',
		session_status: 'completed',
		overall_score: score,
		created_at
	}) satisfies ApplicationSummary;

const applications = [
	app('a', 'Older High', 4.8, '2026-11-01T10:00:00Z'),
	app('b', 'Newer Low', 2.1, '2026-11-09T10:00:00Z')
];

let instance: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	queueUrl.current = initialUrl;
	nav.goto.mockReset().mockImplementation((href: string) => {
		queueUrl.current = new URL(href, initialUrl);
	});
});
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup() {
	const data = {
		job,
		applications,
		status: null,
		counts: countByStatus(applications),
		total: applications.length
	};
	instance = mount(Page, {
		target: document.body,
		props: { data, params: { jobId: 'job-1' } } as never
	});
	flushSync();
	const names = () =>
		[...document.querySelectorAll('tbody tr td:first-child a')].map((a) => a.textContent?.trim());
	return { names };
}

describe('applicant list sorting in the DOM', () => {
	it('toggles from score (high to low) to applied date (newest first) and back', () => {
		const { names } = setup();
		const th = document.querySelector('th[aria-sort]')!;
		const applied = [...document.querySelectorAll('th')].find(
			(h) => h.textContent?.trim() === 'Applied'
		)!;
		expect(th.getAttribute('aria-sort')).toBe('descending');
		expect(applied.getAttribute('aria-sort')).toBe('none');
		expect(names()).toEqual(['Older High', 'Newer Low']);

		applied.querySelector('button')!.click();
		flushSync();
		expect(th.getAttribute('aria-sort')).toBe('none');
		// sortApplications puts the newest first.
		expect(applied.getAttribute('aria-sort')).toBe('descending');
		expect(names()).toEqual(['Newer Low', 'Older High']);

		th.querySelector('button')!.click();
		flushSync();
		expect(th.getAttribute('aria-sort')).toBe('descending');
		expect(applied.getAttribute('aria-sort')).toBe('none');
		expect(names()).toEqual(['Older High', 'Newer Low']);
	});

	it('keeps the phone sort choice when navigating to a status', () => {
		const { names } = setup();
		const sort = document.querySelector('select')!;
		expect(sort.value).toBe('score');
		sort.value = 'applied';
		sort.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(names()).toEqual(['Newer Low', 'Older High']);
		expect(nav.goto).toHaveBeenCalledWith('/dashboard/jobs/job-1?sort=applied', {
			replace: true,
			reset: false
		});
		document.querySelector<HTMLButtonElement>('[role="radio"]:last-child')!.click();
		expect(nav.goto).toHaveBeenCalledWith('/dashboard/jobs/job-1?status=review&sort=applied', {
			reset: false
		});
	});
	it('navigates to ?status= when a filter segment is chosen', () => {
		setup();
		const segment = [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) =>
			b.textContent?.includes('Ready to review')
		)!;
		segment.click();
		flushSync();
		expect(nav.goto).toHaveBeenCalledWith('/dashboard/jobs/job-1?status=review', {
			reset: false
		});
	});
});
