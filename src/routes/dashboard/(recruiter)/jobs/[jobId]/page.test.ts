import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationSummary, Job } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
const state = vi.hoisted(() => ({
	navigating: { to: null },
	page: {
		route: { id: '/dashboard/(recruiter)/jobs/[jobId]' },
		url: new URL('http://app.test/dashboard/jobs/job-1')
	}
}));
vi.mock('$app/state', () => state);

const { default: Page } = await import('./+page.svelte');

const STATUSES = [
	'applied',
	'invited',
	'in_session',
	'scoring',
	'review',
	'shortlisted',
	'rejected',
	'failed'
] as const;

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

function page(
	applications: ApplicationSummary[],
	status: (typeof STATUSES)[number] | null = null
): string {
	const data = { job, applications, status, statuses: STATUSES };
	return render(Page, { props: { data, params: { jobId: 'job-1' } } as never }).body;
}

describe('applicants page', () => {
	it('shows the Spoken English badge in the header only when the job has it on', () => {
		const header = (spoken: boolean) => {
			const data = {
				job: { ...job, spoken_english_required: spoken },
				applications: [],
				status: null,
				statuses: STATUSES
			};
			const body = render(Page, { props: { data, params: { jobId: 'job-1' } } as never }).body;
			return body.split('</h1>')[1].split('<button')[0];
		};
		expect(header(true)).toMatch(
			/bg-subtle[^"]*text-muted[^>]*>[\s\S]*lucide-mic[\s\S]*Spoken English/
		);
		expect(header(false)).not.toContain('Spoken English');
	});

	it('links to the job editor and confirms a save from ?saved=', () => {
		expect(page([])).toContain('href="/dashboard/jobs/job-1/edit"');
		expect(page([])).not.toContain('Job created');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1?saved=created');
		expect(page([])).toContain('Job created');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1?saved=updated');
		expect(page([])).toContain('Changes saved');
		state.page.url = new URL('http://app.test/dashboard/jobs/job-1');
	});

	it('renders each applicant in the table and in the phone list, never truncated', () => {
		const body = page([application]);
		expect(body.split(longName)).toHaveLength(3);
		// The list serves phones and tablets; the five-column table starts at 1024px.
		expect(body).toMatch(/<ul class="[^"]*lg:hidden/);
		expect(body).toMatch(/<div class="[^"]*max-lg:hidden[^"]*"><table/);
		// Secondary text in rows stays above 4.5:1 on the `wash` hover background.
		expect(body.split('<tbody>')[1]).not.toMatch(/[\s"]text-helper/);
		expect(body).toContain('min-h-11');
		expect(body).not.toContain('truncate');
		expect(body).toContain('[overflow-wrap:anywhere]');
		expect(body).toContain('4.50');
		expect(body).toContain('Completed');
		expect(body).toContain('Nov 4, 2026');
	});

	it('shows the job description collapsed, as markdown, without a table of contents', () => {
		const body = page([application]);
		expect(body).toContain('<h2 id="jd-about">About</h2>');
		expect(body).toContain('<strong>screening</strong>');
		expect(body).toMatch(/aria-expanded="false"[^>]*>(<!--[^>]*>| )*Show full description/);
		expect(body).toContain('max-height: 150px');
		expect(body).not.toContain('On this page');
	});

	it('lists the rubric criteria with their weights', () => {
		const body = page([application]);
		expect(body).toContain('Frontend depth');
		expect(body).toContain('Clear tradeoffs');
		// A label on a plain span isn't announced, so the weight is read from sr-only text.
		expect(body).toMatch(
			/bg-wash text-brand[^>]*><span aria-hidden="true">×2<\/span><span class="sr-only">Weight 2<\/span>/
		);
		expect(body).toMatch(
			/bg-subtle text-muted[^>]*><span aria-hidden="true">×1<\/span><span class="sr-only">Weight 1<\/span>/
		);
		expect(body).not.toContain('aria-label="Weight');
	});

	it('labels the filter pills as a group and marks the active one', () => {
		const body = page([application], 'review');
		expect(body).toContain('role="group" aria-label="Filter by status"');
		expect(body.match(/aria-pressed="true"/g)).toHaveLength(1);
	});

	it('shows the no-applicants empty state with the copy action', () => {
		const body = page([]);
		expect(body).toContain('No applicants yet');
		expect(body).toContain('lucide-users');
		expect(body).toContain('Copy apply link');
	});

	it('shows the no-match empty state with a way back to all applicants', () => {
		const body = page([], 'shortlisted');
		expect(body).toContain('No shortlisted applicants');
		expect(body).toContain('lucide-search');
		expect(body).toMatch(
			/href="\/dashboard\/jobs\/job-1"[^>]*>(<!--[^>]*-->|\s)*Show all applicants/
		);
	});
});
