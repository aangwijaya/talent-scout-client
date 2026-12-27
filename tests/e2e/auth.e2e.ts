import { expect, test, type APIRequestContext } from '@playwright/test';
import { expectCompletedRunInHistory } from './run-history';
import { FAKE_API_PORT } from './ports';

// Runtime checks of the recruiter auth rules (docs/LESSONS.md, #13) on a built app that uses the
// real API client against `fake-api.ts`. Unit tests with a fake `fetch` cannot see what Kit's
// router and inner `fetch` actually do.

const FAKE_API = `http://localhost:${FAKE_API_PORT}`;

type Seen = {
	token: string;
	requests: { method: string; path: string; headers: Record<string, string | undefined> }[];
};

test.beforeEach(async ({ request }) => {
	await request.get(`${FAKE_API}/__reset`);
});

for (const path of ['/dashboard/jobs', '/%64ashboard/jobs', '/dashboard/%6Aobs']) {
	test(`${path} without a session redirects to login`, async ({ request }) => {
		const res = await request.get(path, { maxRedirects: 0 });
		expect(res.status()).toBe(303);
		expect(res.headers()['location']).toMatch(/^\/dashboard\/login(\?|$)/);
	});
}

test('login keeps the token in an httpOnly cookie and never sends cookies to the API', async ({
	page,
	context,
	request
}) => {
	await page.goto('/dashboard/login');
	await page.getByLabel('Password', { exact: true }).fill('any-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/dashboard\/jobs$/);

	const { token, requests }: Seen = await (await request.get(`${FAKE_API}/__seen`)).json();

	const cookie = (await context.cookies()).find(({ name }) => name === 'ts_session');
	expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
	expect(cookie?.value).toContain(token);
	expect(await page.evaluate(() => document.cookie)).not.toContain('ts_session');
	expect(await page.content()).not.toContain(token);

	const jobs = requests.filter((r) => r.method === 'GET' && r.path === '/api/v1/jobs');
	expect(jobs.length).toBeGreaterThan(0);
	for (const { headers } of requests) expect(headers.cookie).toBeUndefined();
	for (const { headers } of jobs) expect(headers.authorization).toBe(`Bearer ${token}`);
});

// Answer authenticity (client#83, server#81) against `fake-api.ts`. Kept in this file because
// it runs in the one-worker project that shares the fake API's request log.
test.describe('answer authenticity', () => {
	const ENTRY_SESSION = 'e2e-entry-session-token';
	const INVITED_SESSION = 'e2e-entry-invited-token';
	const ASSESSED_APP = 'e2e00000-0000-4000-8000-0000000000a1';
	const UNASSESSED_APP = 'e2e00000-0000-4000-8000-0000000000a2';
	const VOICE_APP = 'e2e00000-0000-4000-8000-0000000000a3';
	const SPOKEN_MESSAGE = 'e2e00000-0000-4000-8000-0000000000d1';
	const DELETED_MESSAGE = 'e2e00000-0000-4000-8000-0000000000d2';
	const PASTED = 'I led the migration of our checkout to Svelte 5 and cut drop-off by a third.';
	const entries = async (request: APIRequestContext) =>
		(await (await request.get(`${FAKE_API}/__entries`)).json()).received as {
			pasted_chars: number;
			typed_chars: number;
			duration_ms: number;
		}[];

	test('the intro tells the applicant that typing and pasting are noted', async ({ page }) => {
		await page.goto(`/s/${INVITED_SESSION}`);
		// A Notice under the rules card (DESIGN.md §4 "Applicant session").
		const notice = page.getByRole('status').filter({ hasText: 'We note whether' });
		await expect(notice).toHaveText(
			'We note whether answers were typed or pasted. A person reviews this.'
		);
		await expect(page.getByRole('listitem').last()).toHaveText(
			'If you refresh or lose your connection, open this link again to continue.'
		);
	});

	test('a pasted answer goes through with its entry, and the applicant sees no numbers', async ({
		page,
		context,
		request
	}) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await page.goto(`/s/${ENTRY_SESSION}`);
		const box = page.getByLabel('Your answer');
		await expect(box).toBeEnabled();
		await page.evaluate((text) => navigator.clipboard.writeText(text), PASTED);
		await box.focus();
		await page.keyboard.press('ControlOrMeta+V');
		await expect(box).toHaveValue(PASTED);
		await box.press('Enter');
		await expect(page.getByText(PASTED)).toBeVisible();

		await expect.poll(async () => (await entries(request)).length).toBe(1);
		const [entry] = await entries(request);
		expect(entry.pasted_chars).toBe(PASTED.length);
		expect(entry.typed_chars).toBe(0);
		expect(entry.duration_ms).toBeGreaterThanOrEqual(0);

		const text = await page.locator('main').innerText();
		expect(text).not.toMatch(/pasted|typed|\bchars\b/i);
		expect(text).not.toContain(String(PASTED.length));
	});

	test.describe('recruiter review', () => {
		test.beforeEach(async ({ page }) => {
			await page.goto('/dashboard/login');
			await page.getByLabel('Password', { exact: true }).fill('any-password');
			await page.getByRole('button', { name: 'Sign in' }).click();
			await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		});

		test('shows a likely concern with reasons, and an entry line per answer', async ({ page }) => {
			await page.goto(`/dashboard/applications/${ASSESSED_APP}`);
			const card = page.getByRole('region', { name: 'Answer authenticity' });
			await expect(card).toContainText('Likely concern');
			await expect(card.getByRole('listitem')).toHaveText([
				'Answer 1 was pasted in full within three seconds.'
			]);
			await expect(card).toContainText('Advisory only.');
			await expect(card).toContainText('Checked Nov 5, 14:12.');

			const lines = page.getByText(/^Mostly (typed|pasted): /);
			await expect(lines).toHaveCount(2);
			await expect(lines.first()).toHaveText(
				'Mostly pasted: 412 characters pasted, 3 typed, in 2 s'
			);
			await expect(lines.last()).toHaveText(
				'Mostly typed: 186 characters typed, 0 pasted, in 42 s'
			);
		});

		test('the graph replay draws and completes the authenticity node', async ({ page }) => {
			await page.goto('/dashboard/runs/e2e00000-0000-4000-8000-0000000000e1');
			// Event rows start with the same plain names, so match the whole label.
			const node = page.getByRole('button', {
				name: 'Step 08 Check authenticity Passed, AI step',
				exact: true
			});
			await expect(node).toBeVisible();
			await expect(
				page.getByRole('button', { name: /^Step \d+ Your decision .+, Your step/ })
			).toBeVisible();
			await expectCompletedRunInHistory(page);
		});

		test('the audio route forwards Range and never leaks the API or the token', async ({
			page
		}) => {
			const base = `/dashboard/applications/${VOICE_APP}/messages`;
			const part = await page.request.get(`${base}/${SPOKEN_MESSAGE}/audio`, {
				headers: { range: 'bytes=0-3' }
			});
			expect(part.status()).toBe(206);
			const headers = part.headers();
			expect(headers['content-range']).toBe('bytes 0-3/16');
			expect(headers['accept-ranges']).toBe('bytes');
			expect(headers['content-type']).toBe('audio/webm');
			// The route sends `private, no-store`; `handle` sets plain `no-store` on every dashboard
			// response, which is as strict.
			expect(headers['cache-control']).toBe('no-store');
			expect((await part.body()).byteLength).toBe(4);
			const { token } = (await (await page.request.get(`${FAKE_API}/__seen`)).json()) as Seen;
			const sent = JSON.stringify(headers);
			expect(sent).not.toContain(token);
			expect(sent).not.toContain(String(FAKE_API_PORT));

			const whole = await page.request.get(`${base}/${SPOKEN_MESSAGE}/audio`);
			expect(whole.status()).toBe(200);
			expect((await whole.body()).byteLength).toBe(16);

			const gone = await page.request.get(`${base}/${DELETED_MESSAGE}/audio`);
			expect(gone.status()).toBe(410);
			expect(await gone.text()).not.toContain(token);
		});

		test('a recording deleted after the page loaded turns into the deleted note', async ({
			page
		}) => {
			await page.goto(`/dashboard/applications/${VOICE_APP}`);
			await page.getByRole('button', { name: 'Play answer, 2 seconds', exact: true }).click();
			// The player sits above the bubble, so check the answer's whole block.
			const answer = page.locator('div:has(> [id$="0000000000d3"])');
			await expect(answer).toContainText('Recording deleted after 30 days. The transcript stays.');
			await expect(answer.getByRole('button', { name: /^Play answer/ })).toHaveCount(0);
		});

		test('says "Not assessed" when there is no authenticity result', async ({ page }) => {
			await page.goto(`/dashboard/applications/${UNASSESSED_APP}`);
			const card = page.getByRole('region', { name: 'Answer authenticity' });
			await expect(card).toContainText('Not assessed');
			await expect(card).not.toContainText('Checked');
		});
	});
});
