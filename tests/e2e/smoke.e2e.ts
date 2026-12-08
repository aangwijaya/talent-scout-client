import { spawn, type ChildProcess } from 'node:child_process';
import { expect, request, test, type Locator, type Page } from '@playwright/test';
import { DEMO_PORT, REAL_PORT } from './ports';

// Fixture values from src/lib/server/api/fixtures (that module imports `$lib`, which only Vite
// resolves, so the ids are repeated here).
const JOB_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const INVITED_TOKEN = 'mock-invited';
const REVIEW_APPLICATION_ID = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
const VOICE_APPLICATION_ID = 'e1a7c3f0-5b2d-4c8e-9f16-3d2a8b7c4e51';
const SUCCEEDED_RUN_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const PASSWORD = 'mock-password';
const MAX_ANSWERS = 20;

/** Anything under 16px makes iOS Safari zoom in when the field gets focus. */
async function expectNoZoomOnFocus(fields: Locator): Promise<void> {
	// `count()` does not wait, and the composer renders only after Start is handled.
	await expect(fields.first()).toBeVisible();
	const count = await fields.count();
	for (let i = 0; i < count; i++) {
		const size = await fields.nth(i).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
		expect(size, `font-size of field ${i}`).toBeGreaterThanOrEqual(16);
	}
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
	const { scrollWidth, clientWidth } = await page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
	expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

test('apply, finish the screening chat, then review the application', async ({ page }) => {
	await test.step('the viewport allows pinch zoom', async () => {
		await page.goto(`/apply/${JOB_ID}`);
		const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
		expect(viewport).not.toMatch(/user-scalable\s*=\s*no/);
		expect(viewport).not.toMatch(/maximum-scale\s*=\s*1(\.0*)?(\D|$)/);
	});

	await test.step('apply', async () => {
		await expectNoZoomOnFocus(
			page.locator('input[type="text"], input[type="email"], input:not([type])')
		);
		await page.getByLabel('Full name').fill('Rani Putri');
		await page.getByLabel('Email').fill('rani@example.com');
		await page.locator('input[name="cv"]').setInputFiles({
			name: 'cv.pdf',
			mimeType: 'application/pdf',
			buffer: Buffer.from('%PDF-1.4 e2e CV')
		});
		await page.getByRole('button', { name: 'Submit application' }).click();
		await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible();
	});

	await test.step('start the screening: the typing indicator shows until the first words', async () => {
		// Mock mode replays the first question 60–150 ms after Start; a paused clock holds it.
		await page.clock.install();
		await page.goto(`/s/${INVITED_TOKEN}`);
		const start = page.getByRole('button', { name: 'Start screening' });
		await expect(start).toBeEnabled();
		await page.clock.pauseAt(Date.now() + 60_000);
		await start.click();

		const typing = page.getByRole('status', {
			name: 'The interviewer is preparing your first question'
		});
		const log = page.getByRole('log');
		await expect(typing).toBeVisible();
		await expect(page.getByText('Preparing your first question…')).toBeVisible();
		await expect(log.locator('p.shadow-card')).toHaveCount(0);

		await page.clock.resume();
		await expect(log.locator('p.shadow-card').first()).not.toBeEmpty();
		await expect(typing).toBeHidden();
	});

	const answer = page.getByLabel('Your answer');
	const send = page.getByRole('button', { name: 'Send answer' });
	const done = page.getByRole('heading', { name: 'Thank you' });

	await test.step('the composer stays usable on a small screen', async () => {
		await expectNoZoomOnFocus(answer);
		await expect(answer).toBeEnabled();
		const sendBox = await send.boundingBox();
		expect(sendBox?.width).toBeGreaterThanOrEqual(44);
		expect(sendBox?.height).toBeGreaterThanOrEqual(44);

		// The box grows with the answer, then stops at 40% of the viewport and scrolls inside.
		const height = () => answer.evaluate((el) => el.getBoundingClientRect().height);
		const empty = await height();
		await answer.fill('line\n'.repeat(4));
		expect(await height()).toBeGreaterThan(empty);
		await answer.fill('line\n'.repeat(60));
		const cap = await page.evaluate(() => window.innerHeight * 0.4);
		expect(await height()).toBeLessThanOrEqual(cap + 1);
		expect(await answer.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
		await answer.fill('');
		// client#63: the server can still answer 409 `invalid_state` right after
		// `message.completed`. The draft must stay in the locked box and be resent, not dropped.
		let sends = 0;
		await page.route(/\?\/message$/, (route) => {
			if (sends++ > 0) return route.fallback();
			const data = [{ error: 1, code: 2 }, 'Please wait.', 'invalid_state'];
			return route.fulfill({
				json: { type: 'failure', status: 409, data: JSON.stringify(data) }
			});
		});
		await answer.focus();
		await answer.fill('My first answer.');
		await send.click();
		await expect(answer).toBeDisabled();
		await expect(answer).toHaveValue('My first answer.');
		await expect(page.getByRole('log').getByText('My first answer.')).toBeVisible();
		expect(sends).toBe(2);
		await page.unrouteAll();
		await expect(answer).toBeInViewport();
		await expect(send).toBeInViewport();
		await expectNoHorizontalScroll(page);
	});

	await test.step('answer until the finished screen', async () => {
		// The input unlocks after `message.completed`; the last answer ends the session instead and
		// unmounts the composer. One auto-waiting check: `answer.isEnabled()` would wait forever for
		// a textarea that `session.ended` has just removed.
		const ready = done.or(answer.and(page.locator(':enabled')));
		for (let sent = 1; sent < MAX_ANSWERS; sent++) {
			await expect(ready).toBeVisible();
			if (await done.isVisible()) break;
			await answer.fill(`Answer number ${sent + 1}.`);
			await send.click();
		}
		await expect(done).toBeVisible();
	});

	await test.step('sign in and see the scores', async () => {
		await page.goto(`/dashboard/applications/${REVIEW_APPLICATION_ID}`);
		await expect(page).toHaveURL(/\/dashboard\/login/);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(new RegExp(`/dashboard/applications/${REVIEW_APPLICATION_ID}$`));

		// Below `lg` the review page shows one tab at a time.
		const scoresTab = page.getByRole('tab', { name: /scores/i });
		if (await scoresTab.isVisible()) await scoresTab.click();
		const scoreCard = page.getByRole('article', { name: 'Frontend depth' });
		await expect(scoreCard).toBeVisible();
		await expect(page.getByRole('article', { name: 'Communication' })).toBeVisible();
		await expect(page.getByRole('region', { name: 'Answer authenticity' })).toContainText(
			'Likely concern'
		);
	});

	await test.step('replay the run up to the authenticity node', async () => {
		await page.goto(`/dashboard/runs/${SUCCEEDED_RUN_ID}`);
		// A graph node on desktop, a Steps row on phones: the same plain name, kind and status.
		// Event rows start with the same plain names, so match the whole label.
		const node = page.getByRole('button', {
			name: 'Check authenticity, AI step, Passed',
			exact: true
		});
		await expect(node).toBeVisible();
		await expect(page.getByRole('radiogroup', { name: 'View mode' })).toBeVisible();
		await expectNoHorizontalScroll(page);
	});

	await test.step('on phones, the Steps list expands a step and What happened shows all', async () => {
		if ((page.viewportSize()?.width ?? 1280) >= 640) {
			// Desktop: the graph is scaled to fit, never above 100%, and the page never scrolls sideways.
			await expect(page.getByRole('region', { name: /Graph of the run/ })).toBeVisible();
			return;
		}
		const row = page.getByRole('button', { name: /^Score answers, AI step, / });
		const box = await row.boundingBox();
		expect(box?.height ?? 0).toBeGreaterThanOrEqual(56);
		await expect(row).toHaveAttribute('aria-expanded', 'false');
		await row.click();
		await expect(row).toHaveAttribute('aria-expanded', 'true');
		await expect(page.getByText('Rates each criterion from 1 to 5')).toBeVisible();

		const events = page.locator('section[aria-labelledby="events-title"] ol > li');
		await expect(events).toHaveCount(5);
		const showAll = page.getByRole('button', { name: /^Show all \d+ events$/ });
		expect((await showAll.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
		await showAll.click();
		expect(await events.count()).toBeGreaterThan(5);

		// Tapping an event opens its step's row, since phones have no detail panel.
		await events.getByRole('button').filter({ hasText: 'Check evidence passed' }).first().click();
		const evidence = page.getByRole('button', { name: /^Check evidence, Code check, / });
		await expect(evidence).toHaveAttribute('aria-expanded', 'true');
		await expect(evidence).toBeFocused();
		await expectNoHorizontalScroll(page);
		await page.setViewportSize({ width: 390, height: 844 });
		await expectNoHorizontalScroll(page);
	});
});

test('a voice application: play a spoken answer and read the Spoken English card', async ({
	page
}) => {
	await page.goto(`/dashboard/applications/${VOICE_APPLICATION_ID}`);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`/dashboard/applications/${VOICE_APPLICATION_ID}$`));

	await expect(page.getByText('Chose to type')).toBeVisible();
	const play = page.getByRole('button', { name: 'Play answer, 42 seconds', exact: true });
	await play.focus();
	await page.keyboard.press('Enter');
	await expect(
		page.getByRole('button', { name: 'Pause answer, 42 seconds', exact: true })
	).toBeVisible();
	await expect(page.getByRole('slider', { name: 'Answer 1 position' })).toHaveAttribute(
		'aria-valuetext',
		/ of 0:42$/
	);

	const scoresTab = page.getByRole('tab', { name: /scores/i });
	if (await scoresTab.isVisible()) await scoresTab.click();
	const card = page.getByRole('region', { name: 'Spoken English' });
	await expect(card).toContainText('Advisory');
	await expect(card).toContainText('132 wpm');
	await expect(card).toContainText('1 spoken, 1 typed · English');
	await expect(card).toContainText("It doesn't change the scores and never rejects anyone.");
});

test('review page: tabs by keyboard, jump focuses the message, no nested scroll box', async ({
	page,
	isMobile
}) => {
	await page.goto(`/dashboard/applications/${REVIEW_APPLICATION_ID}`);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`/dashboard/applications/${REVIEW_APPLICATION_ID}$`));
	await expect(page.getByRole('button', { name: 'Shortlist' })).toBeVisible();

	const transcriptTab = page.getByRole('tab', { name: 'Transcript' });
	const scoresTab = page.getByRole('tab', { name: /^Scores/ });
	if (isMobile) {
		for (const target of [
			page.getByRole('link', { name: 'CV (PDF)' }),
			page.getByRole('link', { name: 'Graph run' }),
			transcriptTab
		]) {
			const box = await target.boundingBox();
			expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
		}
		await transcriptTab.focus();
		await page.keyboard.press('ArrowRight');
		await expect(scoresTab).toHaveAttribute('aria-selected', 'true');
		await expect(scoresTab).toBeFocused();
		await expectNoHorizontalScroll(page);
	} else {
		await expect(scoresTab).toBeHidden();
	}

	const jump = page.getByRole('link', { name: 'Jump to message →' }).first();
	const id = (await jump.getAttribute('href'))?.slice(1) ?? '';
	await jump.click();
	if (isMobile) await expect(transcriptTab).toHaveAttribute('aria-selected', 'true');
	await expect(page.locator(`[id="${id}"]`)).toBeFocused();

	const nested = await page
		.locator('#panel-transcript')
		.evaluate((panel) =>
			[panel, ...panel.querySelectorAll('*')].some(
				(el) =>
					['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
					el.scrollHeight > el.clientHeight
			)
		);
	expect(nested).toBe(false);
});

test('at tablet width the jobs and applicants pages do not scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 768, height: 1024 });
	await page.goto('/dashboard/jobs');
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/dashboard\/jobs$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
	await expectNoHorizontalScroll(page);

	await page.goto(`/dashboard/jobs/${JOB_ID}`);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expectNoHorizontalScroll(page);
});

test('without DEMO_PASSWORD there is no demo card and no apply notice', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/dashboard\/login/);
	await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Demo access' })).toHaveCount(0);

	await page.goto(`/apply/${JOB_ID}`);
	await expect(page.getByRole('heading', { name: 'Your details' })).toBeVisible();
	await expect(page.getByText(/This is a public demo/)).toHaveCount(0);
});

test.describe('public demo', () => {
	// The mock `webServer` runs without DEMO_PASSWORD, so these tests preview the same build with
	// it set. The fixture value is the mock password, so the shown password signs in.
	let server: ChildProcess | undefined;
	let base = '';

	test.beforeAll(async () => {
		const port = DEMO_PORT + test.info().parallelIndex;
		base = `http://localhost:${port}`;
		server = spawn('pnpm', ['preview', '--port', String(port), '--strictPort'], {
			env: { ...process.env, USE_MOCK: 'true', DEMO_PASSWORD: PASSWORD, DEMO_JOB_ID: JOB_ID },
			stdio: 'ignore',
			detached: true
		});
		const http = await request.newContext();
		await expect
			.poll(
				() =>
					http.get(base, { maxRedirects: 0 }).then(
						(res) => res.status(),
						() => 0
					),
				{ timeout: 20_000 }
			)
			.toBeGreaterThan(0);
		await http.dispose();
	});

	test.afterAll(() => {
		if (server?.pid) process.kill(-server.pid);
	});

	test('a fresh visitor signs in with the shown demo password', async ({ page, context }) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
		await page.goto(`${base}/dashboard/login`);

		const card = page.getByRole('status').filter({ hasText: 'Demo access' });
		await expect(card).toContainText('This is a public demo. Sign in with the password below.');
		const shown = await card.getByTestId('demo-password').innerText();
		expect(shown).toBe(PASSWORD);

		const copy = card.getByRole('button', { name: 'Copy demo password' });
		await copy.click();
		await expect(copy).toContainText('Copied');
		await expect(card.locator('[aria-live="polite"]')).not.toBeEmpty();
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(PASSWORD);

		await page.getByLabel('Password', { exact: true }).fill(shown);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
	});

	const HERO = 'A first interview for every applicant.';

	/** Opens the sign-in dialog from the top bar, as a visitor on the landing. */
	async function openSignIn(page: Page) {
		await page.goto(`${base}/`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(HERO);
		const link = page.getByRole('banner').getByRole('link', { name: 'Sign in' });
		await expect(link).toHaveAttribute('href', '/dashboard/login');
		await link.click();
		const dialog = page.getByRole('dialog', { name: 'Sign in' });
		await expect(dialog).toBeVisible();
		return { link, dialog };
	}

	test('a visitor signs in from the dialog on the landing and lands on Jobs', async ({ page }) => {
		const { dialog } = await openSignIn(page);
		await expect(page).toHaveURL(`${base}/`);
		await expect(page.getByRole('link', { name: 'Apply to the demo job' })).toHaveAttribute(
			'href',
			`/apply/${JOB_ID}`
		);
		const field = dialog.getByLabel('Password', { exact: true });
		await expect(field).toBeFocused();
		await expect(dialog.getByTestId('demo-password')).toHaveText(PASSWORD);
		await expect(dialog.getByRole('button', { name: 'Copy demo password' })).toBeVisible();

		await field.fill(PASSWORD);
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
		await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
	});

	test('a wrong password shows the error in the dialog and stays on /', async ({ page }) => {
		const { dialog } = await openSignIn(page);
		await dialog.getByLabel('Password', { exact: true }).fill('not-the-password');
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(dialog.getByRole('alert')).toHaveText('That password is not correct.');
		await expect(dialog.getByLabel('Password', { exact: true })).toHaveAttribute(
			'aria-invalid',
			'true'
		);
		await expect(page).toHaveURL(`${base}/`);
	});

	test('the dialog closes on Esc, Close and the backdrop, and gives focus back', async ({
		page
	}) => {
		const { link, dialog } = await openSignIn(page);
		await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(link).toBeFocused();

		await link.click();
		await dialog.getByRole('button', { name: 'Close' }).click();
		await expect(dialog).toBeHidden();
		await expect(link).toBeFocused();

		await link.click();
		await page.mouse.click(5, 5);
		await expect(dialog).toBeHidden();
		await expect(page).toHaveURL(`${base}/`);
	});

	test('on a phone the dialog sits at the top with 16px gutters', async ({ page }) => {
		await page.setViewportSize({ width: 375, height: 667 });
		const { dialog } = await openSignIn(page);
		const box = await dialog.boundingBox();
		expect(box).toMatchObject({ x: 16, y: 24, width: 375 - 32 });
	});

	test('a Ctrl-click on "Sign in" still follows the link', async ({ page, context }) => {
		await page.goto(`${base}/`);
		const opened = context.waitForEvent('page');
		await page
			.getByRole('banner')
			.getByRole('link', { name: 'Sign in' })
			.click({ modifiers: ['ControlOrMeta'] });
		const tab = await opened;
		await tab.waitForLoadState();
		expect(new URL(tab.url()).pathname).toBe('/dashboard/login');
		await expect(page.getByRole('dialog')).toBeHidden();
	});

	test('signing out returns to the landing', async ({ page }) => {
		const { dialog } = await openSignIn(page);
		await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);

		await page.getByRole('button', { name: 'Log out' }).click();
		await expect(page).toHaveURL(`${base}/`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(HERO);
	});

	test('"Watch a run" scrolls to the run and sets #run', async ({ page }) => {
		await page.goto(`${base}/`);
		const heading = page.getByRole('heading', { name: 'Watch one interview run.' });
		await expect(heading).not.toBeInViewport();
		await page.getByRole('link', { name: 'Watch a run', exact: true }).click();
		await expect(heading).toBeInViewport();
		await expect(page).toHaveURL(/#run$/);
		await expect(page.locator('#run')).toBeFocused();
	});

	for (const width of [390, 1280]) {
		test(`the landing fits ${width}px without sideways scroll, with 44px targets on touch`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(`${base}/`);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			await expectNoHorizontalScroll(page);

			const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
			if (!touch) return;
			const targets = page.locator('a:visible, button:visible');
			const count = await targets.count();
			expect(count).toBeGreaterThan(0);
			for (let i = 0; i < count; i++) {
				const box = await targets.nth(i).boundingBox();
				const name = await targets.nth(i).innerText();
				expect(Math.min(box?.width ?? 0, box?.height ?? 0), name).toBeGreaterThanOrEqual(44);
			}
		});
	}

	test('at 1280px each repo name in "Read the code" stays on one line', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto(`${base}/`);
		for (const repo of ['talent-scout-server', 'talent-scout-client']) {
			const name = page.getByRole('link', { name: new RegExp(repo) }).getByText(repo, {
				exact: true
			});
			await expect(name).toBeVisible();
			const lines = await name.evaluate((el) => {
				const height = el.getBoundingClientRect().height;
				const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
				return Math.round(height / lineHeight);
			});
			expect(lines, repo).toBe(1);
		}
	});

	// K-R10c: a bleed hangs at most 120px past the 1120px content, so on wide screens only the
	// outer margins grow. At 1280 the overhang is the whole gutter, so the bleeds still touch.
	for (const width of [1280, 1920, 2560]) {
		test(`at ${width}px every bleed stays within 120px of the content`, async ({ page }) => {
			await page.setViewportSize({ width, height: 1000 });
			await page.goto(`${base}/`);
			const box = async (locator: Locator) => {
				const b = await locator.boundingBox();
				if (!b) throw new Error(`no box for ${locator}`);
				return { left: b.x, right: b.x + b.width, width: b.width };
			};
			const banner = page.getByRole('banner');
			const content = await box(banner.locator('> div'));
			const logo = await box(banner.getByText('Talent Scout', { exact: true }));
			const signIn = await box(banner.getByRole('link', { name: 'Sign in' }));
			const h1 = await box(page.getByRole('heading', { level: 1 }));
			const player = await box(page.locator('figure:has([data-stage])'));
			const demo = await box(page.locator('[data-demo-block]'));
			const panel = await box(page.locator('[data-run-panel]'));
			const ticker = await box(page.locator('[data-run-ticker]'));
			const viewport = await page.evaluate(() => document.documentElement.clientWidth);

			expect(content.width).toBeCloseTo(1120, 0);
			expect(Math.abs(logo.left - h1.left), 'logo lines up with the h1').toBeLessThanOrEqual(1);
			expect(
				Math.abs(signIn.right - content.right),
				'Sign in at the content edge'
			).toBeLessThanOrEqual(1);
			expect(player.right - content.right, 'player overhang').toBeLessThanOrEqual(120.5);
			expect(player.width, 'player width').toBeLessThanOrEqual(560.5);
			expect(content.left - demo.left, 'demo overhang').toBeLessThanOrEqual(120.5);
			expect(panel.right - content.right, 'run panel overhang').toBeLessThanOrEqual(120.5);
			expect(ticker.right, 'ticker inside the panel').toBeLessThanOrEqual(panel.right + 0.5);
			const steps = await box(page.locator('[data-steps]').filter({ visible: true }));
			expect(
				Math.abs(steps.right - player.right),
				'steps end where the player ends'
			).toBeLessThanOrEqual(2);
			await expectNoHorizontalScroll(page);

			// The 80px desktop headline wraps to exactly three lines in its 7/12 column.
			const h1Lines = await page.getByRole('heading', { level: 1 }).evaluate((el) => {
				const style = getComputedStyle(el);
				return {
					fontSize: parseFloat(style.fontSize),
					lines: el.getBoundingClientRect().height / parseFloat(style.lineHeight)
				};
			});
			expect(h1Lines.fontSize, 'h1 size').toBe(80);
			expect(h1Lines.lines, 'h1 lines').toBeGreaterThanOrEqual(2.7);
			expect(h1Lines.lines, 'h1 lines').toBeLessThanOrEqual(3.3);

			if (width === 1280) {
				expect(player.right).toBeCloseTo(viewport, 0);
				expect(panel.right).toBeCloseTo(viewport, 0);
				expect(demo.left).toBeCloseTo(0, 0);
			}

			// A corner at the viewport edge stays square; a corner off it is rounded.
			const radius = (selector: string, corner: 'TopRight' | 'TopLeft') =>
				page
					.locator(selector)
					.evaluate((el, c) => parseFloat(getComputedStyle(el)[`border${c}Radius`]), corner);
			const rounded = width > 1280;
			for (const [selector, corner] of [
				['figure:has([data-stage])', 'TopRight'],
				['[data-run-panel]', 'TopRight'],
				['[data-run-ticker]', 'TopRight'],
				['[data-demo-block]', 'TopLeft']
			] as const) {
				expect((await radius(selector, corner)) > 0, `${selector} ${corner} rounded`).toBe(rounded);
			}
		});
	}

	// One shared breakpoint: at 1360 the bleeds touch the viewport edge, so every outer corner is
	// square; at 1361 they all leave it, and every outer corner rounds off together.
	for (const [width, rounded] of [
		[1360, false],
		[1361, true]
	] as const) {
		test(`at ${width}px the bleed corners are ${rounded ? 'rounded' : 'square'}`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height: 1000 });
			await page.goto(`${base}/`);
			for (const [selector, corner] of [
				['figure:has([data-stage])', 'borderTopRightRadius'],
				['[data-run-panel]', 'borderTopRightRadius'],
				['[data-run-ticker]', 'borderTopRightRadius'],
				['[data-run-ticker]', 'borderBottomRightRadius'],
				['[data-demo-block]', 'borderTopLeftRadius']
			] as const) {
				const radius = await page
					.locator(selector)
					.evaluate((el, c) => parseFloat(getComputedStyle(el)[c]), corner);
				expect(radius > 0, `${selector} ${corner}`).toBe(rounded);
			}
		});
	}

	test('at 390px the first applicant-steps tile snaps 16px from the screen edge', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`${base}/`);
		await page.waitForLoadState('networkidle');
		const tile = page.locator('[data-steps]:visible > div').first();
		await expect(tile).toBeAttached();
		const x = (await tile.boundingBox())?.x ?? -1;
		expect(Math.abs(x - 16)).toBeLessThanOrEqual(1);
	});

	test('a signed-in recruiter at / lands on Jobs', async ({ page }) => {
		await page.goto(`${base}/dashboard/login`);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);

		await page.goto(`${base}/`);
		await expect(page).toHaveURL(`${base}/dashboard/jobs`);
		await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
	});

	test('the apply page warns that the demo is public', async ({ page }) => {
		await page.goto(`${base}/apply/${JOB_ID}`);
		await expect(page.getByRole('status').filter({ hasText: 'public demo' })).toContainText(
			'This is a public demo: anyone can read what you submit. Use a sample CV, not your real one.'
		);
	});
});

test.describe('job description', () => {
	// Served by `fake-api.ts` behind the real-API preview; the mock fixtures have one short JD.
	const LONG_JD = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e01`;
	const SHORT_JD = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e02`;
	const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;
	const toggle = (page: Page) => page.getByRole('button', { name: /Show (full description|less)/ });
	const applyLink = (page: Page) => page.getByRole('link', { name: 'Apply', exact: true });

	test('a long JD starts collapsed, expands, and stays expanded after a form error', async ({
		page
	}) => {
		await page.goto(LONG_JD);
		const body = page.locator('[data-collapsed]');
		const last = page.getByRole('heading', { name: 'How to apply' });
		await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
		await expect(body).toHaveAttribute('data-collapsed', 'true');
		expect((await body.boundingBox())?.height).toBeLessThanOrEqual(300);

		await toggle(page).click();
		await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
		await expect(toggle(page)).toHaveText('Show less');
		await expect(body).toHaveAttribute('data-collapsed', 'false');
		expect((await body.boundingBox())?.height).toBeGreaterThan(300);
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport();

		await page.getByLabel('Full name').fill('Rani Putri');
		await page.getByLabel('Email').fill('rani@example.com');
		await page.locator('input[name="cv"]').setInputFiles({
			name: 'cv.pdf',
			mimeType: 'application/pdf',
			buffer: Buffer.from('%PDF-1.4 e2e CV')
		});
		await page.getByRole('button', { name: 'Submit application' }).click();
		await expect(page.getByRole('alert')).toBeVisible();
		await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
	});

	test('the table of contents expands the JD and jumps to a section', async ({ page }) => {
		await page.goto(LONG_JD);
		const toc = page.getByRole('navigation', { name: 'On this page' });
		await expect(toc.getByRole('link')).toHaveCount(4);
		await toc.getByRole('link', { name: 'How to apply' }).click();
		await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
		await expect(page.getByRole('heading', { name: 'How to apply' })).toBeInViewport();
	});

	test('on a phone the sticky Apply button reaches the form', async ({ page }) => {
		test.skip(!isPhone(page), 'the Apply bar is for screens below 1024px');
		await page.goto(LONG_JD);
		await expect(applyLink(page)).toBeInViewport();
		await applyLink(page).click();
		await expect(page.getByLabel('Full name')).toBeInViewport();
		await expect(page.getByLabel('Full name')).toBeFocused();
		await expect(applyLink(page)).toBeHidden();
		await expectNoHorizontalScroll(page);
	});

	test('on desktop the form sits beside the JD, without an Apply bar', async ({ page }) => {
		test.skip(isPhone(page), 'two columns from 1024px');
		await page.goto(LONG_JD);
		await expect(page.getByLabel('Full name')).toBeInViewport();
		await expect(applyLink(page)).toBeHidden();
	});

	test('a short JD has no toggle, table of contents or Apply bar', async ({ page }) => {
		await page.goto(SHORT_JD);
		await expect(page.getByText('Own frontend quality.')).toBeVisible();
		await expect(page.locator('.md br')).toHaveCount(1);
		await expect(toggle(page)).toHaveCount(0);
		await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0);
		await expect(applyLink(page)).toHaveCount(0);
	});
});

test.describe('voice interview (mock)', () => {
	const VOICE_TOKEN = 'mock-voice-invited';
	// From MOCK_TRANSCRIPT in src/lib/server/api/fixtures.
	const TRANSCRIPT = 'I led the move of our checkout to Svelte';

	/** A fake microphone and `MediaRecorder`: Playwright's Chromium has no real audio input. */
	async function fakeMicrophone(page: Page, allow = true): Promise<void> {
		await page.addInitScript((allowed) => {
			const getUserMedia = async () => {
				if (!allowed) throw new DOMException('denied', 'NotAllowedError');
				return { getTracks: () => [{ stop() {} }] };
			};
			Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia } });
			class FakeRecorder {
				static isTypeSupported = (type: string) => type === 'audio/webm;codecs=opus';
				state = 'inactive';
				mimeType: string;
				ondataavailable: ((e: { data: Blob }) => void) | null = null;
				onstop: (() => void) | null = null;
				constructor(_: unknown, options: { mimeType?: string }) {
					this.mimeType = options.mimeType ?? '';
				}
				start() {
					this.state = 'recording';
				}
				stop() {
					this.state = 'inactive';
					setTimeout(() => {
						this.ondataavailable?.({ data: new Blob([new Uint8Array(4000)]) });
						this.onstop?.();
					});
				}
			}
			Object.defineProperty(window, 'MediaRecorder', { value: FakeRecorder });
		}, allow);
	}

	const TEXT_NOTE = 'Answering in text. The recruiter sees that this answer was typed.';

	async function startVoice(
		page: Page,
		choice: 'Start with voice' | 'Answer in text instead',
		token = VOICE_TOKEN
	) {
		await page.goto(`/s/${token}`);
		await expect(page.getByText('third-party service (Groq)')).toBeVisible();
		await page.getByRole('button', { name: choice }).click();
	}

	/** Clicks Send answer and returns the posted `?/message` fields (Kit sends them urlencoded). */
	async function sendAnswer(page: Page): Promise<URLSearchParams> {
		const sent = page.waitForRequest((r) => r.url().endsWith('?/message'));
		await page.getByRole('button', { name: 'Send answer' }).click();
		return new URLSearchParams((await sent).postData() ?? '');
	}
	const entryOf = (form: URLSearchParams) => JSON.parse(form.get('entry') ?? 'null');

	test('consent, record, review, re-record, then send the spoken answer', async ({ page }) => {
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		const record = page.getByRole('button', { name: 'Start recording your answer' });
		await expect(record).toBeEnabled();
		expect((await record.boundingBox())?.width).toBeGreaterThanOrEqual(44);
		// The budget line shows only under 5:00 left.
		await expect(page.getByText(/Recording time left/)).toHaveCount(0);

		await record.click();
		const stop = page.getByRole('button', { name: 'Stop recording' });
		await expect(stop).toBeVisible();
		await expect(page.getByText('Stops by itself at 2:00.')).toBeVisible();
		// Keyboard only from here: Enter on the focused button stops the recording.
		await stop.focus();
		await page.keyboard.press('Enter');
		await expect(page.getByText("What we heard (you can't edit it)")).toBeVisible();
		await expect(page.getByTestId('transcript')).toContainText(TRANSCRIPT);

		await page.getByRole('button', { name: 'Re-record' }).click();
		await page.getByRole('button', { name: 'Stop recording' }).click();
		await expect(page.getByTestId('transcript')).toContainText(TRANSCRIPT);

		const form = await sendAnswer(page);
		expect(form.get('audio_id')).toMatch(/^[0-9a-f-]{36}$/);
		expect(form.has('content')).toBe(false);
		expect(form.toString()).not.toContain('checkout');
		expect(entryOf(form)).toMatchObject({
			mode: 'spoken',
			rerecord_count: 1,
			start_latency_ms: expect.any(Number),
			speaking_ms: expect.any(Number)
		});
	});

	test('type instead sends a typed answer marked chose_text, and voice stays on offer', async ({
		page
	}) => {
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		await expect(page.getByRole('button', { name: 'Start recording your answer' })).toBeEnabled();
		await page.getByRole('button', { name: 'Type instead' }).click();
		await expect(
			page.getByText('Answering in text. The recruiter sees that this answer was typed.')
		).toBeVisible();
		await expect(page.getByRole('button', { name: 'Answer by voice' })).toBeVisible();
		await page.getByLabel('Your answer').fill('A typed answer.');
		const form = await sendAnswer(page);
		expect(form.get('content')).toBe('A typed answer.');
		expect(entryOf(form)).toMatchObject({ mode: 'typed', fallback_reason: 'chose_text' });
	});

	test('declining recording types every answer, with no way back to voice', async ({ page }) => {
		await fakeMicrophone(page);
		await startVoice(page, 'Answer in text instead');
		await expect(page.getByLabel('Your answer')).toBeEnabled();
		await expect(page.getByRole('button', { name: 'Answer by voice' })).toHaveCount(0);
		await page.getByLabel('Your answer').fill('Typed.');
		const form = await sendAnswer(page);
		expect(entryOf(form)).toMatchObject({ mode: 'typed', fallback_reason: 'declined_recording' });
	});

	test('a blocked microphone switches to text', async ({ page }) => {
		await fakeMicrophone(page, false);
		await startVoice(page, 'Start with voice');
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await expect(page.getByText('Your browser blocked the microphone')).toBeVisible();
		await expect(page.getByText(TEXT_NOTE)).toBeVisible();
		await expect(page.getByRole('button', { name: 'Answer by voice' })).toHaveCount(0);
		await page.getByLabel('Your answer').fill('Typed.');
		const form = await sendAnswer(page);
		expect(entryOf(form)).toMatchObject({
			mode: 'typed',
			fallback_reason: 'microphone_unavailable'
		});
	});

	test('the answer that spends the budget can still be sent; then voice is off', async ({
		page
	}) => {
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice', 'mock-voice-low-budget');
		await expect(page.getByText('Recording time left: 0:01 of 20:00')).toBeVisible();
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		// No stop click: the recorder stops by itself at the one second left.
		await expect(page.getByTestId('transcript')).toContainText(TRANSCRIPT);
		await expect(page.getByRole('button', { name: 'Send answer' })).toBeEnabled();
		// No time is left to record again, and a new take would drop the one under review.
		await expect(page.getByRole('button', { name: 'Re-record' })).toBeDisabled();
		const form = await sendAnswer(page);
		expect(entryOf(form)).toMatchObject({ mode: 'spoken' });
		await expect(page.getByText(TEXT_NOTE)).toBeVisible();
		await expect(page.getByRole('button', { name: 'Start recording your answer' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Answer by voice' })).toHaveCount(0);
	});

	test('a 409 spent budget switches to text for the rest of the session', async ({ page }) => {
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice', 'mock-voice-budget-refused');
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await page.getByRole('button', { name: 'Stop recording' }).click();
		await expect(page.getByText("You've used all the recording time")).toBeVisible();
		await expect(page.getByText(TEXT_NOTE)).toBeVisible();
		await expect(page.getByRole('button', { name: 'Answer by voice' })).toHaveCount(0);
		await page.getByLabel('Your answer').fill('Typed.');
		const form = await sendAnswer(page);
		expect(entryOf(form)).toMatchObject({ mode: 'typed', fallback_reason: 'transcription_failed' });
	});

	test('recording and review are announced; the level meter keeps one AudioContext', async ({
		page
	}) => {
		await page.addInitScript(() => {
			const counted = window as unknown as { audioContexts: number };
			counted.audioContexts = 0;
			class FakeAudioContext {
				constructor() {
					counted.audioContexts++;
				}
				createAnalyser() {
					return { fftSize: 256, getByteTimeDomainData() {} };
				}
				createMediaStreamSource() {
					return { connect() {} };
				}
				close() {
					return Promise.resolve();
				}
			}
			Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext });
		});
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		const status = page.getByTestId('voice-status');
		await expect(status).toHaveAttribute('aria-live', 'polite');
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await expect(status).toHaveText('Recording. Tap to stop.');
		await expect(page.getByText('●')).toHaveClass(/\btext-danger-text\b/);
		await expect(page.getByText('0:01 / 2:00')).toBeVisible();
		await expect(page.getByText('0:02 / 2:00')).toBeVisible();
		expect(
			await page.evaluate(() => (window as unknown as { audioContexts: number }).audioContexts)
		).toBe(1);
		await page.getByRole('button', { name: 'Stop recording' }).click();
		await expect(status).toHaveText('Transcript ready. Review it, then send.');
	});

	test('the time-up notice shows in a voice session too', async ({ page }) => {
		await page.clock.install();
		await fakeMicrophone(page);
		await page.goto('/s/mock-voice-active');
		await expect(page.getByRole('button', { name: 'Start recording your answer' })).toBeVisible();
		await page.clock.fastForward('16:00');
		const notice = page.getByText('Time is up. Wrapping up your session…');
		await expect(notice).toBeVisible();
		await expect(notice).toHaveAttribute('aria-live', 'polite');
	});

	test('at 320 px no button wraps to two lines', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await fakeMicrophone(page);
		await page.goto(`/s/${VOICE_TOKEN}`);
		const oneLine = async (name: string) => {
			const box = await page.getByRole('button', { name }).boundingBox();
			// `lg` is the 52px main applicant action (DESIGN.md §3); a second line would make it taller.
			expect(box?.height, name).toBeLessThanOrEqual(52);
		};
		await oneLine('Start with voice');
		await oneLine('Answer in text instead');
		await page.getByRole('button', { name: 'Start with voice' }).click();
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await page.getByRole('button', { name: 'Stop recording' }).click();
		await oneLine('Send answer');
		await oneLine('Re-record');
		await oneLine('Type instead');
		await expectNoHorizontalScroll(page);
	});
});

test.describe('applicant pages at 390px', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	async function minTarget(locator: Locator) {
		const box = await locator.boundingBox();
		expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
	}

	test('apply: a chosen CV, Remove and Submit fit without sideways scroll', async ({ page }) => {
		await page.goto(`/apply/${JOB_ID}`);
		await expect(page.getByRole('list', { name: 'What happens next' })).toBeVisible();
		await page.locator('input[name="cv"]').setInputFiles({
			name: 'a-very-long-sample-curriculum-vitae-file-name-for-testing.pdf',
			mimeType: 'application/pdf',
			buffer: Buffer.from('%PDF-1.4 e2e CV')
		});
		const remove = page.getByRole('button', { name: /^Remove / });
		await expect(remove).toBeVisible();
		await minTarget(remove);
		await minTarget(page.getByRole('button', { name: 'Submit application' }));
		await expectNoHorizontalScroll(page);
		await remove.click();
		await expect(page.getByText('PDF, up to 2 MB')).toBeVisible();
	});

	test('session: the intro and the composer fit, and Send answer is a 48px target', async ({
		page
	}) => {
		await page.goto(`/s/${INVITED_TOKEN}`);
		await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
		await expectNoHorizontalScroll(page);
		await page.getByRole('button', { name: 'Start screening' }).click();
		const send = page.getByRole('button', { name: 'Send answer' });
		await expect(send).toBeVisible();
		await expect(page.getByText('Your answer', { exact: true })).toBeVisible();
		expect((await send.boundingBox())?.height).toBe(48);
		await expectNoHorizontalScroll(page);
	});
});

test.describe('whole-row links and apply alignment', () => {
	// Each test sets its own viewport, so the phone project would only repeat them.
	test.skip(({ isMobile }) => isMobile, 'sets its own viewport');

	async function signIn(page: Page) {
		await page.goto('/dashboard/login');
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
	}

	const jobRow = (page: Page) =>
		page.locator('table tbody tr').filter({ has: page.locator(`a[href$="/jobs/${JOB_ID}"]`) });
	const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

	/** A real click on a cell's centre: `locator.click()` refuses when the row link covers it. */
	async function clickCell(page: Page, cell: Locator) {
		const box = await cell.boundingBox();
		if (!box) throw new Error('cell is not laid out');
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	}

	test('jobs table at 1280: the row opens the job; Copy and Edit keep their own action', async ({
		page,
		context
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await signIn(page);
		const row = jobRow(page);

		await row.getByRole('button', { name: /^Copy apply link for/ }).click();
		await expect(page.getByText('Apply link copied to the clipboard.')).toBeAttached();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/apply/${JOB_ID}`);

		// 2px below the top border sits in the dead strip between rows.
		const box = await row.boundingBox();
		const created = await row.locator('td').nth(4).boundingBox();
		if (!box || !created) throw new Error('row is not laid out');
		const strip = await page.evaluate(
			([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href') ?? null,
			[created.x + created.width / 2, box.y + 2]
		);
		expect(strip).toBeNull();
		await page.mouse.click(created.x + created.width / 2, box.y + 2);
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);

		await clickCell(page, row.locator('td').nth(4));
		await expect(page).toHaveURL(new RegExp(`/dashboard/jobs/${JOB_ID}$`));

		await page.goBack();
		await jobRow(page)
			.getByRole('link', { name: /^Edit / })
			.click();
		await expect(page).toHaveURL(new RegExp(`/dashboard/jobs/${JOB_ID}/edit$`));
	});

	test('applicants table at 1280: a click on the score cell opens the applicant', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await signIn(page);
		await page.goto(`/dashboard/jobs/${JOB_ID}`);
		const row = page.locator('table tbody tr').first();
		// The resolved href, since the SSR attribute can be relative (`../../dashboard/...`).
		const href = await row
			.locator('a')
			.first()
			.evaluate((a) => (a as HTMLAnchorElement).href);
		await clickCell(page, row.locator('td').nth(2));
		await expect(page).toHaveURL(href);
	});

	test('keyboard: each desktop row keeps one tab stop for the name link', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await signIn(page);
		for (const row of await page.locator('table tbody tr').all()) {
			const stops = row.locator(FOCUSABLE);
			// The name link, then Copy and Edit.
			await expect(stops).toHaveCount(3);
			await expect(stops.first()).toHaveAttribute('href', /\/dashboard\/jobs\/[^/]+$/);
			await expect(row.locator('a[href]:not([href$="/edit"])')).toHaveCount(1);
		}
		await page.goto(`/dashboard/jobs/${JOB_ID}`);
		for (const row of await page.locator('table tbody tr').all()) {
			const stops = row.locator(FOCUSABLE);
			await expect(stops).toHaveCount(1);
			await expect(stops).toHaveAttribute('href', /\/dashboard\/applications\//);
		}
	});

	for (const width of [1280, 1920]) {
		test(`apply at ${width}: the content lines up with the header`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(`/apply/${JOB_ID}`);
			const h1 = await page.getByRole('heading', { level: 1 }).boundingBox();
			const container = await page.locator('main header > div').boundingBox();
			const about = await page.getByRole('region', { name: 'About the role' }).boundingBox();
			const form = await page.locator('#apply').boundingBox();
			if (!h1 || !container || !about || !form) throw new Error('apply page is not laid out');
			expect(Math.abs(about.x - h1.x)).toBeLessThanOrEqual(1);
			expect(Math.abs(form.x + form.width - (container.x + container.width))).toBeLessThanOrEqual(
				1
			);
			await expectNoHorizontalScroll(page);
		});
	}

	test('apply at 390: the h1 and the first card start at 16px', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`/apply/${JOB_ID}`);
		const h1 = await page.getByRole('heading', { level: 1 }).boundingBox();
		const about = await page.getByRole('region', { name: 'About the role' }).boundingBox();
		expect(h1?.x).toBe(16);
		expect(about?.x).toBe(16);
		await expectNoHorizontalScroll(page);
	});
});
