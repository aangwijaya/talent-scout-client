import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { Job } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));

const { default: Page } = await import('./+page.svelte');

const job = {
	id: 'job-1',
	title: 'Senior Frontend Engineer',
	status: 'open',
	apply_url: 'https://talentscout-id.vercel.app/apply/job-1',
	application_count: 3,
	description: 'About the role',
	rubric: [],
	created_at: '2026-11-04T10:00:00Z'
} as unknown as Job;

const page = (jobs: Job[]) => render(Page, { props: { data: { jobs }, params: {} } as never }).body;

describe('jobs page', () => {
	it('shows the empty state as an h2 with one New job action', () => {
		const body = page([]);
		expect(body).toMatch(/<h2[^>]*>No jobs yet<\/h2>/);
		expect(body).toContain('Create a job and share its apply link to start screening.');
		expect(body).toContain('lucide-briefcase');
		// DESIGN.md: one primary action per screen, so the header button steps aside while the list is empty.
		expect(body.match(/href="\/dashboard\/jobs\/new"/g)).toHaveLength(1);
	});

	it('keeps New job in a PageHeader with the "N of 20 jobs" meta once there are jobs', () => {
		const body = page([job]);
		expect(body.match(/href="\/dashboard\/jobs\/new"/g)).toHaveLength(1);
		const header = body.split('</header>')[0];
		expect(header).toContain(
			"1 of 20 jobs · Share a job's apply link with candidates. Open a job to see its applicants."
		);
		expect(header).toContain('New job');
	});

	it('replaces New job with the limit Notice at 20 jobs', () => {
		const jobs = Array.from({ length: 20 }, (_, i) => ({ ...job, id: `job-${i}` }));
		const body = page(jobs);
		const header = body.split('</header>')[0];
		expect(header).toContain('20 of 20 jobs');
		expect(body).not.toContain('href="/dashboard/jobs/new"');
		expect(body).not.toMatch(/<button[^>]*>(<!--[^>]*-->|<svg[\s\S]*?<\/svg>|\s)*New job/);
		expect(body).toMatch(
			/role="status"[^>]*bg-subtle[\s\S]*You've reached the limit of 20 jobs\. Edit an existing job instead of creating a new one\./
		);
	});

	it('gives Copy and Edit the same small neutral button style', () => {
		const rows = page([job]).split('<tbody>')[1];
		const copy = rows.match(/<button[^>]*aria-label="Copy apply link for[^>]*>/)?.[0] ?? '';
		const edit = rows.match(/<a[^>]*aria-label="Edit Senior Frontend Engineer"[^>]*>/)?.[0] ?? '';
		const cls = (tag: string) =>
			tag
				.match(/class="([^"]*)"/)?.[1]
				.split(' ')
				.sort() ?? [];
		expect(cls(copy)).toContain('border-line');
		expect(cls(copy)).toContain('bg-card');
		expect(cls(copy)).toEqual(cls(edit));
		expect(rows).toContain('lucide-pencil');
	});

	it('shows the Spoken English chip only on spoken jobs, next to the criteria count', () => {
		const spoken = { ...job, id: 'job-2', title: 'Support Lead', spoken_english_required: true };
		const rows = page([job, spoken]).split('<tbody>')[1].split('<tr');
		expect(rows.filter((r) => r.includes('Spoken English'))).toHaveLength(1);
		expect(rows.find((r) => r.includes('Support Lead'))).toMatch(/bg-ai-tint[\s\S]*Spoken English/);
		expect(rows.find((r) => r.includes('Senior Frontend'))).toContain('0 criteria');
	});

	it('keeps the six-column table for 1024px and up and a list row below it', () => {
		const body = page([job]);
		expect(body).toMatch(/<div class="[^"]*max-lg:hidden[^"]*"><table/);
		expect(body).toMatch(/<ul class="[^"]*lg:hidden/);
		expect(body).toContain('3 applicants · Open · Nov 4, 2026');
		expect(body.match(/aria-label="Copy apply link for Senior Frontend Engineer"/g)).toHaveLength(
			2
		);
	});

	it('uses muted, not helper, for secondary text in the rows', () => {
		const rows = page([job]).split('<tbody>')[1];
		// `disabled:text-helper` on a disabled button is fine; plain `text-helper` text is not.
		expect(rows).not.toMatch(/[\s"]text-helper/);
	});
});
