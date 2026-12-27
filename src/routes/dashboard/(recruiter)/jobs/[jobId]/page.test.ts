import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationSummary, Job } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
const state = vi.hoisted(() => ({
	navigating: { to: null },
	page: {
		route: { id: '/dashboard/(recruiter)/jobs/[jobId]' },
		url: new URL('http://app.test/dashboard/jobs/job-1')
	}
}));
vi.mock('$app/state', () => state);

const { default: Page } = await import('./+page.svelte');
const { countByStatus } = await import('./applicants');

const job = {
	id: 'job-1',
	title: 'Senior Frontend Engineer',
	status: 'open',
	apply_url: 'https://talentscout-id.vercel.app/apply/job-1',
	application_count: 1,
	description: `## About\n\n${'We build **screening** tools. '.repeat(40)}`,
	rubric: [
		{ key: 'frontend_depth', label: 'Frontend depth', description: 'Svelte, state', weight: 2 },
		{ key: 'communication', label: 'Communication', description: 'Clear tradeoffs', weight: 1 }
	]
} as Job;

const longName = 'Aleksandra Wiśniewska-Kowalczyk';
const application: ApplicationSummary = {
	id: 'app-1',
	job_id: 'job-1',
	name: longName,
	email: 'aleksandra.wisniewska-kowalczyk@example-company-with-a-long-domain.com',
	status: 'review',
	session_status: 'completed',
	overall_score: 4.5,
	created_at: '2026-11-04T10:00:00Z'
};

const second: ApplicationSummary = {
	...application,
	id: 'app-2',
	name: 'Budi Santoso',
	email: 'budi@example.com',
	status: 'invited',
	session_status: 'invited',
	overall_score: null,
	created_at: '2026-11-06T10:00:00Z'
};

type Status = ApplicationSummary['status'];

function body(
	applications: ApplicationSummary[],
	{ status = null, jobPatch = {} }: { status?: Status | null; jobPatch?: Partial<Job> } = {}
): string {
	const data = {
		job: { ...job, ...jobPatch },
		applications: status ? applications.filter((a) => a.status === status) : applications,
		status,
		counts: countByStatus(applications),
		total: applications.length
	};
	return render(Page, { props: { data, params: { jobId: 'job-1' } } as never }).body;
}

const header = (html: string) => html.split('</header>')[0];

describe('applicants page', () => {
	it('shows the shared Spoken English chip in the header only when the job has it on', () => {
		const spoken = (on: boolean) => header(body([], { jobPatch: { spoken_english_required: on } }));
		const chip = spoken(true).match(/<span class="([^"]*bg-ai-tint[^"]*)">[\s\S]*?<\/span>/);
		expect(chip?.[1].split(' ')).toEqual(
			expect.arrayContaining(['bg-ai-tint', 'text-ai-text', 'font-semibold'])
		);
		expect(chip?.[0]).toMatch(/lucide-mic[\s\S]*Spoken English/);
		expect(spoken(false)).not.toContain('Spoken English');
	});

	it('does not invite applications on a closed job', () => {
		const html = body([application], { jobPatch: { status: 'closed' } });
		expect(html).toContain('1 applicant ·');
		expect(html).not.toContain('Copy apply link');
		expect(body([], { jobPatch: { status: 'closed' } })).not.toContain('Share the apply link');
	});
	it('has a Jobs breadcrumb, the job status badge, the meta and both actions', () => {
		const top = header(body([application, second]));
		expect(top).toMatch(/aria-label="Breadcrumb"[\s\S]*href="\/dashboard\/jobs"[^>]*>Jobs</);
		expect(top).toContain('Open');
		expect(top).toContain('2 applicants');
		expect(top).toMatch(/href="\/dashboard\/jobs\/job-1\?status=review"[^>]*>1 ready to review</);
		expect(top).toContain('Edit job');
		expect(top).toContain('Copy apply link');
	});

	it('filters with a radio SegmentedControl: All plus one segment per status with applicants', () => {
		const html = body([application, second]);
		expect(html).toContain('role="radiogroup" aria-label="Filter by status"');
		expect(html.match(/role="radio"/g)).toHaveLength(3);
		const segment = (label: string, count: number) =>
			new RegExp(`${label}(<!--[^>]*-->|\\s)*<span[^>]*tabular-nums[^>]*>${count}<`);
		expect(html).toMatch(segment('All', 2));
		expect(html).toMatch(segment('Ready to review', 1));
		expect(html).toMatch(segment('Invited', 1));
		expect(html).not.toMatch(/Shortlisted(<!--[^>]*-->|\s)*<span[^>]*tabular-nums/);
	});

	it('marks the filtered status as checked and shows only those rows', () => {
		const html = body([application, second], { status: 'review' });
		expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
		const checked = html.match(/<button[^>]*aria-checked="true"[\s\S]*?<\/button>/)?.[0];
		expect(checked).toContain('Ready to review');
		expect(checked).toContain('data-tone="ink"');
		expect(html).toContain(longName);
		expect(html).not.toContain('Budi Santoso');
	});

	it('shows the status badge with the session label under it, and no Session column', () => {
		const html = body([application]);
		const table = html.split('<tbody>')[1].split('</tbody>')[0];
		expect(table).toMatch(/Ready to review[\s\S]*text-swiss-muted[^>]*>Completed</);
		expect(html).not.toMatch(/<th[^>]*>Session<\/th>/);
	});

	it('sorts by overall score high to low by default, with aria-sort on its header', () => {
		const html = body([second, application]);
		expect(html).toMatch(/<th[^>]*aria-sort="descending"[^>]*>(<!--[^>]*-->|\s)*<button/);
		const rows = html.split('<tbody>')[1];
		expect(rows.indexOf(longName)).toBeLessThan(rows.indexOf('Budi Santoso'));
		expect(html).toContain('Sort by');
		expect(rows).toContain('—');
	});

	it('keeps About this job collapsed above the table', () => {
		const html = body([application]);
		const details = html.match(/<details[^>]*>/)?.[0] ?? '';
		expect(details).not.toMatch(/\sopen/);
		expect(html.indexOf('<details')).toBeLessThan(html.indexOf('<table'));
		expect(html).toContain('About this job');
		expect(html).toContain('About this job · 2 criteria');
		expect(html).toContain('<h2 id="jd-about">About</h2>');
		expect(html).toContain('<strong>screening</strong>');
		expect(html).toContain('Clear tradeoffs');
	});

	it('links to the job editor and confirms a save from ?saved=', () => {
		expect(body([])).toContain('href="/dashboard/jobs/job-1/edit"');
		expect(body([])).not.toContain('Job created');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1?saved=created');
		expect(body([])).toContain('Job created');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1?saved=updated');
		expect(body([])).toContain('Changes saved');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1');
	});

	it('renders each applicant in the table and in the phone list, never truncated', () => {
		const html = body([application]);
		expect(html.split(longName)).toHaveLength(3);
		expect(html).toMatch(/<div class="lg:hidden">[\s\S]*<ul/);
		expect(html).toMatch(/<div class="[^"]*max-lg:hidden[^"]*"><table/);
		// Secondary text in rows stays above 4.5:1 on the `wash` hover background.
		expect(html.split('<tbody>')[1]).not.toMatch(/[\s"]text-helper/);
		expect(html).toContain('min-h-11');
		expect(html).toContain('[overflow-wrap:anywhere]');
		expect(html).toContain('4.50');
		expect(html).toContain('4 Nov 2026');
	});

	it('shows the no-applicants empty state with the copy action', () => {
		const html = body([]);
		expect(html).toContain('No applicants yet');
		expect(html).toContain('lucide-users');
	});

	it('shows the no-match empty state with a way back to all applicants', () => {
		const html = body([application], { status: 'shortlisted' });
		expect(html).toContain('No shortlisted applicants');
		expect(html).toContain('lucide-search');
		expect(html).toMatch(
			/href="\/dashboard\/jobs\/job-1"[^>]*>(<!--[^>]*-->|\s)*Show all applicants/
		);
	});
});
