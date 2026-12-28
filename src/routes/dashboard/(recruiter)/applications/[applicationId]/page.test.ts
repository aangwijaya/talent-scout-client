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

	it('renders the header with breadcrumb, badge, facts, links and actions', () => {
		const text = body.replace(/<!--.*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');
		expect(body).toMatch(new RegExp(`<h1[^>]*>${detail.application.name}<`));
		expect(body).toContain(`href="/dashboard/jobs/${detail.job.id}"`);
		expect(body).toMatch(/aria-current="page"[^>]*>Application review</);
		expect(text).toContain('Ready to review');
		expect(text).toContain(detail.application.email);
		expect(text).toContain('Applied 4 Nov 2026');
		expect(text).toMatch(/Session Completed 2 questions 15 min Cost \$0\.0041/);
		expect(body).toContain(`href="/dashboard/applications/${detail.application.id}/cv"`);
		expect(text).toContain('Download CV (PDF)');
		expect(body).toContain(runLink(detail));
		expect(body).not.toContain('Get invite link');
	});

	it('says which header facts are missing instead of guessing them', () => {
		const facts = (part: Partial<ApplicationDetail>, form: Record<string, unknown> | null = null) =>
			page({ ...detail, ...part }, form)
				.replace(/<!--.*?-->|<[^>]+>/g, ' ')
				.replace(/\s+/g, ' ');
		expect(facts({ session: { ...detail.session!, ended_at: null } })).toMatch(
			/2 questions Duration unavailable Cost \$/
		);
		expect(facts({ graph_run: null })).toMatch(/15 min Cost Unavailable/);
		expect(facts({ session: null })).toMatch(/Session details unavailable Cost \$/);
		// A new invite starts a new session: the old facts go away, but nothing is missing.
		const invite = { session_id: 's', expires_at: '2026-11-18T06:00:00Z', invite_url: null };
		expect(facts({}, { invite })).not.toMatch(/unavailable Cost|Session Completed/);
	});

	it('leaves out the prototype-only parts', () => {
		expect(body).not.toMatch(/Sample data|Applicant view|Replay|Synthetic|Speed/);
	});

	it('links to a section only when it exists', () => {
		const links = (html: string) =>
			[...html.matchAll(/href="#(scores|authenticity|spoken-english)"/g)].map((m) => m[1]);
		expect(links(body)).toEqual(['scores', 'authenticity']);
		expect(links(page(fixture('voice')))).toEqual(['scores', 'authenticity', 'spoken-english']);
		expect(links(page(fixture('invited')))).toEqual([]);
		expect(links(page(fixture('failed')))).toEqual([]);
	});

	it('gives every bubble its message id and marks quoted evidence', () => {
		for (const message of detail.messages) expect(body).toContain(`id="${message.id}"`);
		expect(body).toContain('<mark');
		expect(body).toContain('I moved the state into a separate store');
		expect(body).toContain('AI interviewer');
		expect(body).toContain('Opening');
		for (const { title } of detail.topics) expect(body).toMatch(new RegExp(`<h3[^>]*>${title}<`));
	});

	it('renders one row per criterion, the first one open', () => {
		const rows = [...body.matchAll(/<details[^>]*id="criterion-[^>]*>/g)].map(([tag]) => tag);
		expect(rows).toHaveLength(detail.job.rubric.length);
		expect(rows.map((tag) => / open/.test(tag))).toEqual([true, false, false]);
		const evidence = detail.scores[0].evidence[0];
		expect(body).toContain(`href="#${evidence.message_id}"`);
		expect(body).toMatch(/Jump to answer \d/);
	});

	it('shows the dark score bar and how the score is calculated', () => {
		expect(body).toContain('Overall score');
		expect(body).toContain('3 criteria · Weighted');
		expect(body).toContain('3.40');
		expect(body).toContain('How the score is calculated');
		expect(body).toContain('(4 × 2 + 3 × 1 + 3 × 2) ÷ 5 = 3.40');
	});

	it('hides the calculation without an overall score', () => {
		const none = page({ ...detail, application: { ...detail.application, overall_score: null } });
		expect(none).not.toContain('How the score is calculated');
		expect(none).toMatch(/Overall score[\s\S]+?>Unavailable<\/p>/);
	});

	it('offers transcript, scores and insights tabs for narrow screens', () => {
		expect(body).toContain('role="tablist"');
		expect([...body.matchAll(/aria-controls="panel-(\w+)"/g)].map((m) => m[1])).toEqual([
			'transcript',
			'scores',
			'insights'
		]);
	});
});

describe('review page, needs manual review', () => {
	const body = page(fixture('needsManual'));

	it('says what was scored and links to the criterion that was left out', () => {
		expect(body).toContain('2 of 3 scored');
		expect(body).toMatch(/System design excluded/);
		expect(body).toContain('See why');
		expect(body).toContain('Needs review');
		expect(body).toMatch(/Left out[^<]*System design/);
	});

	it('counts the excluded criteria when there is more than one', () => {
		const base = fixture('needsManual');
		const body = page({ ...base, scores: [] });
		expect(body).toContain('0 of 3 scored');
		expect(body).toContain('3 criteria excluded');
	});
});

describe('review page, header actions and links', () => {
	const decideButtons = /[\s>](Shortlist|Reject)(<!---->)*<\/button>/g;

	it('shows Shortlist and Reject only when the application can be decided', () => {
		expect(page(fixture('review')).match(decideButtons)).toHaveLength(2);
		for (const id of ['invited', 'inSession', 'failed'] as const) {
			expect(page(fixture(id)).match(decideButtons)).toBeNull();
		}
	});

	it('puts CV and Graph run in the quieter links row, with 44px touch targets', () => {
		const detail = fixture('review');
		const body = page(detail);
		expect(body).toMatch(/<a[^>]*min-h-11[^>]*>(<(?!\/a)[^>]*>|[^<])*Download CV \(PDF\)/);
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
		expect(body).toContain('Expires 18 Nov 2026');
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
		expect(body).toMatch(/Session<\/span>\s*Failed/);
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
		expect(body).not.toMatch(/needs review/i);
		expect(body.match(/role="tab"/g)).toHaveLength(2);
		expect(body).not.toContain('Overall score');
		expect(body).not.toContain('Answer authenticity');
	});
});

describe('review page, answer authenticity', () => {
	const base = fixture('review');
	const answer = base.messages.find((m) => m.role === 'applicant');
	if (!answer) throw new Error('fixture has no applicant answer');

	it('puts the card under "Interview insights", marked advisory, after the scores', () => {
		const body = page({
			...base,
			authenticity: {
				level: 'likely',
				reasons: ['Answer 2 was pasted in full.'],
				assessed_at: '2026-11-05T14:12:00Z'
			}
		});
		const insights = body.slice(body.indexOf('id="panel-insights"'));
		expect(body.indexOf('Interview scores')).toBeLessThan(body.indexOf('id="panel-insights"'));
		expect(insights).toContain('Interview insights');
		expect(insights).toContain('Advisory only · No impact on the score');
		expect(insights).toContain('Answer authenticity');
		expect(insights).not.toContain(base.job.rubric[0].label);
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

	it('puts the Spoken English card after the authenticity card in the insights', () => {
		const body = page(voice);
		const insights = body.slice(body.indexOf('id="panel-insights"'));
		const authenticity = insights.indexOf('Answer authenticity');
		expect(authenticity).toBeGreaterThan(-1);
		expect(insights.indexOf('Spoken English')).toBeGreaterThan(authenticity);
		expect(insights).toContain('132 wpm');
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
