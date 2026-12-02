import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { MOCK_APPLICATION_IDS, applications } from '$lib/server/api/fixtures';
import type { ApplicationDetail } from '$lib/server/api/types';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
vi.mock('$app/forms', () => ({ enhance: () => ({}) }));
vi.mock('$app/navigation', () => ({ invalidate: async () => {} }));

const { default: Page } = await import('./+page.svelte');

type Ids = keyof typeof MOCK_APPLICATION_IDS;

/** The graph page links back to the review through `?from=`. */
const runLink = (detail: ApplicationDetail) =>
	`href="/dashboard/runs/${detail.graph_run?.id}?from=${detail.application.id}"`;

function fixture(id: Ids): ApplicationDetail {
	const found = applications.find((d) => d.application.id === MOCK_APPLICATION_IDS[id]);
	if (!found) throw new Error(id);
	return found;
}

function page(detail: ApplicationDetail, form: Record<string, unknown> | null = null): string {
	const params = { applicationId: detail.application.id };
	return render(Page, { props: { data: { detail }, form, params } as never }).body;
}

describe('review page, scored application', () => {
	const detail = fixture('review');
	const body = page(detail);

	it('renders the header with breadcrumb, badge, meta, links and actions', () => {
		expect(body).toMatch(/<h1[^>]*class="[^"]*text-heading-sm font-extrabold/);
		expect(body).toContain(`href="/dashboard/jobs/${detail.job.id}"`);
		expect(body).toContain('Review');
		expect(body).toContain(detail.application.email);
		expect(body).toContain('Session completed · 2 questions · 15 min');
		expect(body).toContain('$0.0041');
		expect(body).toContain(`href="/dashboard/applications/${detail.application.id}/cv"`);
		expect(body).toContain(runLink(detail));
		expect(body).toContain('Shortlist');
		expect(body).toContain('Reject');
		expect(body).not.toContain('Get invite link');
	});

	it('ends the breadcrumb at the job title on phones; the name stays in the h1', () => {
		const current = body.match(/<li(?:(?!<\/li>)[\s\S])*aria-current="page"[\s\S]*?<\/li>/)?.[0];
		expect(current).toContain(detail.application.name);
		expect(current).toMatch(/^<li[^>]*class="[^"]*max-sm:hidden/);
		expect(body).toMatch(new RegExp(`<h1[^>]*>${detail.application.name}<`));
	});

	it('gives every bubble its message id and marks quoted evidence', () => {
		for (const message of detail.messages) expect(body).toContain(`id="${message.id}"`);
		expect(body).toContain('<mark');
		expect(body).toContain('I moved the state into a separate store');
		expect(body).toContain('AI interviewer · Opening');
		expect(body).toContain('Topic 1');
	});

	it('renders a ScoreCard per criterion with score, bar, rationale and evidence link', () => {
		expect(body).toContain('aria-label="4 out of 5"');
		expect(body).toContain('<blockquote');
		const evidence = detail.scores[0].evidence[0];
		expect(body).toContain(`href="#${evidence.message_id}"`);
		expect(body).toContain('Jump to message');
		expect(body).toContain('Overall score');
		expect(body).toContain('/ 5, weighted');
		expect(body).toContain('3.40');
	});

	it('offers transcript and scores tabs for narrow screens', () => {
		expect(body).toContain('role="tablist"');
		expect(body.match(/role="tab"/g)).toHaveLength(2);
	});
});

describe('review page, needs manual review', () => {
	const body = page(fixture('needsManual'));

	it('shows the badge, the dash and the left-out notice', () => {
		expect(body).toContain('Needs your review');
		expect(body).toContain('1 criterion needs your review.');
		expect(body).toContain('left out of the overall score');
		expect(body).toContain('1 needs your review');
		expect(body).toMatch(
			/role="tab"[^>]*>\s*Scores\s*(<!--[^>]*-->)?\s*<span[^>]*text-warning-text[^>]*>· 1 needs review/
		);
	});

	it('words the Scores tab for two criteria', () => {
		const base = fixture('needsManual');
		const rubric = base.job.rubric.slice(0, 2);
		const body = page({ ...base, job: { ...base.job, rubric }, scores: [] });
		expect(body).toContain('· 2 need review');
		expect(body).toContain('2 criteria need your review.');
	});
});

describe('review page, header actions and links', () => {
	const decideButtons = / (Shortlist|Reject)(<!---->)*<\/button>/g;

	it('shows Shortlist and Reject only when the application can be decided', () => {
		expect(page(fixture('review')).match(decideButtons)).toHaveLength(2);
		for (const id of ['invited', 'inSession', 'failed'] as const) {
			expect(page(fixture(id)).match(decideButtons)).toBeNull();
		}
	});

	it('puts CV and Graph run in the quieter links row, with 44px touch targets', () => {
		const detail = fixture('review');
		const body = page(detail);
		expect(body).toMatch(/<a[^>]*touch:min-h-11[^>]*>(<(?!\/a)[^>]*>|[^<])*CV \(PDF\)/);
		expect(body).toContain('Graph run');
		expect(body).not.toContain('Get invite link');
	});

	it('offers Get invite link for invited sessions and failed applications only', () => {
		expect(page(fixture('invited'))).toContain('Get invite link');
		expect(page(fixture('failed'))).toContain('Get invite link');
		expect(page(fixture('shortlisted'))).not.toContain('Get invite link');
	});
});

describe('review page, one notice region', () => {
	const notices = (body: string) => body.match(/data-notice/g)?.length ?? 0;

	it('renders a single notice even when several apply; errors win', () => {
		const base = fixture('needsManual');
		const body = page(
			{
				...base,
				decision: { value: 'shortlist', note: '', decided_at: base.application.created_at }
			},
			{ decisionError: 'invalid_state' }
		);
		expect(notices(body)).toBe(1);
		expect(body).toContain("Couldn't save the decision");
		expect(body).not.toContain('criterion needs your review.');
	});

	it('a new invite link replaces the failure notice', () => {
		const body = page(fixture('failed'), {
			invite: { session_id: 's', expires_at: '2026-11-18T06:00:00Z', invite_url: 'https://x/s/t' }
		});
		expect(notices(body)).toBe(1);
		expect(body).toContain('New invite link');
	});

	it('shows exactly one notice for each plain state', () => {
		for (const id of ['review', 'needsManual', 'shortlisted', 'inSession', 'failed'] as const) {
			expect(notices(page(fixture(id)))).toBeLessThanOrEqual(1);
		}
		expect(notices(page(fixture('needsManual')))).toBe(1);
	});
});

describe('review page, decisions', () => {
	it('shows the decision banner instead of the actions', () => {
		const body = page(fixture('shortlisted'));
		expect(body).toContain('role="status"');
		expect(body).toMatch(/Shortlisted [a-z0-9 ]+/);
		expect(body).toContain('Strong on state management.');
		expect(body).toContain('Change to reject');
		expect(body).not.toContain('Confirm shortlist');
	});

	it('shows the result of a decision made right now', () => {
		const body = page(fixture('review'), {
			status: 'rejected',
			decision: { value: 'reject', note: '', decided_at: new Date().toISOString() }
		});
		expect(body).toContain('Rejected just now');
		expect(body).toContain('No note.');
		expect(body).toContain('Change to shortlist');
	});

	it('explains a 409 from the decision action', () => {
		const body = page(fixture('review'), { decisionError: 'invalid_state' });
		expect(body).toContain("Couldn't save the decision");
		expect(body).toContain('This application is not ready for a decision yet.');
		expect(body).toContain('Reload');
	});
});

describe('review page, other states', () => {
	it('invited: no transcript yet, a Get invite link action and the new link once made', () => {
		const detail = fixture('invited');
		expect(page(detail)).toContain("The screening hasn't started");
		const body = page(detail, {
			invite: {
				session_id: 's',
				expires_at: '2026-11-18T06:00:00Z',
				invite_url: 'https://talentscout-id.vercel.app/s/new-token'
			}
		});
		expect(body).toContain('Get invite link');
		expect(body).toContain('New invite link');
		expect(body).toContain('https://talentscout-id.vercel.app/s/new-token');
		expect(body).toContain('Expires Nov 18, 2026');
		expect(body).not.toContain('Confirm shortlist');
		expect(body).not.toMatch(/>\s*Shortlist\s*</);
	});

	it('email mode: confirms the invite was sent', () => {
		const body = page(fixture('invited'), {
			invite: { session_id: 's', expires_at: '2026-11-18T06:00:00Z', invite_url: null }
		});
		expect(body).toContain('New invite sent by email.');
	});

	it('failed: alert banner with a graph link and Get invite link', () => {
		const detail = fixture('failed');
		const body = page(detail);
		expect(body).toContain('role="alert"');
		expect(body).toContain('The screening could not finish');
		expect(body).toContain("Adi's screening ended with a system error");
		expect(body).toContain(runLink(detail));
		expect(body).toContain('Get invite link');
		expect(body).toContain('Session failed · ');
		expect(body).not.toContain("The screening hasn't started");
	});

	it('failed: after a new invite the application reads as invited, with the new link', () => {
		const body = page(fixture('failed'), {
			status: 'invited',
			invite: {
				session_id: 's',
				expires_at: '2026-11-18T06:00:00Z',
				invite_url: 'https://talentscout-id.vercel.app/s/retry-token'
			}
		});
		expect(body).toMatch(/>\s*Invited\s*</);
		expect(body).not.toMatch(/>\s*Failed\s*</);
		expect(body).not.toContain('The screening could not finish');
		expect(body).toContain('https://talentscout-id.vercel.app/s/retry-token');
	});

	it('in session: progress banner, transcript so far, no decision', () => {
		const detail = fixture('inSession');
		const body = page(detail);
		expect(body).toContain('Scoring is running. This page updates by itself.');
		expect(body).toContain(`id="${detail.messages[0].id}"`);
		expect(body).not.toMatch(/>\s*Shortlist\s*</);
	});

	it('scoring: explains the wait and shows skeleton cards', () => {
		const base = fixture('review');
		const body = page({
			...base,
			application: { ...base.application, status: 'scoring', overall_score: null },
			scores: []
		});
		expect(body).toContain('Scoring is running. This page updates by itself.');
		expect(body).toContain('aria-busy="true"');
		expect(body).not.toMatch(/>\s*Shortlist\s*</);
		expect(body).not.toContain('needs review');
		expect(body).toMatch(/role="tab"[^>]*>\s*Scores\s*</);
	});
});

describe('review page, answer authenticity', () => {
	const base = fixture('review');
	const answer = base.messages.find((m) => m.role === 'applicant');
	if (!answer) throw new Error('fixture has no applicant answer');

	it('puts the card between the overall score and the criteria, first in the Scores tab', () => {
		const body = page({
			...base,
			authenticity: {
				level: 'likely',
				reasons: ['Answer 2 was pasted in full.'],
				assessed_at: '2026-11-05T14:12:00Z'
			}
		});
		const scores = body.slice(body.indexOf('id="panel-scores"'));
		const overall = scores.indexOf('Overall score');
		const card = scores.indexOf('Answer authenticity');
		const criterion = scores.indexOf(base.job.rubric[0].label);
		expect(overall).toBeGreaterThan(-1);
		expect(card).toBeGreaterThan(overall);
		expect(criterion).toBeGreaterThan(card);
		expect(body).toContain('Likely concern');
	});

	it('shows "Not assessed" when the check did not run', () => {
		expect(page({ ...base, authenticity: null })).toContain('Not assessed');
	});

	it('adds one entry line under an answer with an entry and none without', () => {
		const entry = { pasted_chars: 412, typed_chars: 3, duration_ms: 2_400 };
		const bare = { ...base, messages: base.messages.map((m) => ({ ...m, entry: null })) };
		const messages = bare.messages.map((m) => (m.id === answer.id ? { ...m, entry } : m));
		const body = page({ ...bare, messages });
		expect(body.match(/Mostly (typed|pasted): /g)).toHaveLength(1);
		expect(body).toContain('Mostly pasted: 412 characters pasted, 3 typed, in 2 s');
		expect(page(bare)).not.toMatch(/Mostly (typed|pasted): /);
	});
});

describe('review page, voice session', () => {
	const voice = fixture('voice');

	it('puts the Spoken English card between the authenticity card and the score cards', () => {
		const body = page(voice);
		const scores = body.slice(body.indexOf('id="panel-scores"'));
		const authenticity = scores.indexOf('Answer authenticity');
		const card = scores.indexOf('Spoken English');
		const criterion = scores.indexOf(voice.job.rubric[0].label);
		expect(authenticity).toBeGreaterThan(-1);
		expect(card).toBeGreaterThan(authenticity);
		expect(criterion).toBeGreaterThan(card);
		expect(scores).toContain('132 wpm');
	});

	it('shows the mode chips and a player pointed at the BFF audio route', () => {
		const body = page(voice);
		const spoken = voice.messages.find(({ audio }) => audio?.status === 'available');
		expect(body).toContain('data-mode="spoken"');
		expect(body).toContain('Chose to type');
		expect(body).toContain(
			`src="/dashboard/applications/${voice.application.id}/messages/${spoken?.id}/audio"`
		);
	});

	it('shows "Not available" after a finished voice run without fluency', () => {
		const body = page(fixture('voiceDeleted'));
		expect(body).toContain('Not available');
		expect(body).toContain('Recording deleted after 30 days. The transcript stays.');
	});

	it('shows no card in a text session or before the run finishes', () => {
		expect(page(fixture('review'))).not.toContain('Spoken English');
		const running = {
			...voice,
			fluency: null,
			graph_run: { id: 'r', status: 'running' as const, cost_usd: 0 }
		};
		const body = page(running);
		expect(body).not.toContain('Spoken English');
		expect(body).not.toContain('Not available');
	});
});
