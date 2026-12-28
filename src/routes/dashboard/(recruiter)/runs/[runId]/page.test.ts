import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { MOCK_RUN_ID, MOCK_RUNNING_RUN_ID } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));

const { default: Page } = await import('./+page.svelte');

function page(runId: string, from: string | null = null): string {
	const run = graphRunSnapshot(runId);
	if (!run) throw new Error(runId);
	return render(Page, {
		props: { data: { run, stream: null, from, applicantName: null }, params: { runId } } as never
	}).body;
}

/** The opening tag of the Live toggle. */
const liveButton = (body: string) =>
	body.match(/<button[^>]*>(?:(?!<\/button>)[\s\S])*Live/)?.[0] ?? '';
const DISABLED = /\sdisabled(=""|[\s>])/;

describe('graph run page', () => {
	it('disables Live for an ended run, explains why, and opens in Replay', () => {
		const body = page(MOCK_RUN_ID);
		const live = liveButton(body);
		expect(live).toMatch(DISABLED);
		expect(live).toContain('aria-describedby="live-ended"');
		expect(body).toContain('id="live-ended"');
		expect(body).toContain('The run has ended, so only replay is available.');
		expect(body).toMatch(/role="radiogroup"[^>]*aria-label="View mode"/);
		expect(body).toMatch(/role="radio"[^>]*aria-checked="true"(?:(?!<\/button>)[\s\S])*Replay/);
	});

	it('opens a running run in Live, with Live enabled', () => {
		const body = page(MOCK_RUNNING_RUN_ID);
		const live = liveButton(body);
		expect(live).not.toMatch(DISABLED);
		expect(live).toContain('role="radio"');
		expect(live).toContain('aria-checked="true"');
		expect(body).not.toContain('only replay is available');
		expect(body).toContain('role="status"');
	});

	it('shows the loading skeleton until the first event arrives', () => {
		expect(page(MOCK_RUN_ID)).toContain('aria-label="Loading graph run"');
	});

	it('links back to the application review it came from, or to jobs', () => {
		const from = '11111111-2222-4333-8444-555555555555';
		expect(page(MOCK_RUN_ID, from)).toContain(`href="/dashboard/applications/${from}"`);
		expect(page(MOCK_RUN_ID)).toContain('href="/dashboard/jobs"');
	});

	it('fills the layout without a 100vw breakout', () => {
		const body = page(MOCK_RUN_ID);
		expect(body).not.toMatch(/w-screen|50vw|-mt-\d|mb-\[-/);
	});

	it('uses the snapshot for status while the events load', () => {
		expect(page(MOCK_RUN_ID)).toContain('Passed');
		expect(page(MOCK_RUNNING_RUN_ID)).toContain('Running');
	});

	it('numbers the Live status from received events only, not the snapshot', () => {
		const run = graphRunSnapshot(MOCK_RUNNING_RUN_ID);
		expect(run?.last_seq).toBeGreaterThan(0);
		const status =
			page(MOCK_RUNNING_RUN_ID).match(/<p role="status"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
		expect(status).not.toContain(`#${run?.last_seq}`);
	});

	it('shows the full run id in a closed disclosure and a generic heading', () => {
		const body = page(MOCK_RUN_ID);
		expect(body).toMatch(/<button[^>]*aria-expanded="false"[^>]*>\s*Run details/);
		expect(body).toMatch(/<dl[^>]*id="run-details"[^>]*class="[^"]*\bhidden\b/);
		expect(body).toContain(MOCK_RUN_ID);
		expect(body).toMatch(/<h1[^>]*>\s*Graph run\s*<\/h1>/);
	});

	it('has one quiet live region in the header: the per-event status line is not live', () => {
		const [header, graph] = page(MOCK_RUNNING_RUN_ID).split('aria-label="Graph"');
		const live = header.match(/<[^>]*(role="status"|aria-live)[^>]*>/g) ?? [];
		expect(live).toHaveLength(1);
		expect(live[0]).toContain('sr-only');
		expect(graph).toMatch(/<p class="[^"]*">\s*(Receiving events|Connecting|Reconnecting)/);
	});
});
