import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, request, test, type Locator, type Page } from '@playwright/test';
import { DEMO_PORT, FAKE_API_PORT, REAL_PORT } from './ports';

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

const progress = (page: Page) => page.getByRole('list', { name: 'Application progress' });

async function expectStage(page: Page, name: string, status: string) {
	await expect.soft(progress(page).getByRole('listitem')).toHaveCount(3, { timeout: 1000 });
	await expect
		.soft(progress(page).locator('[aria-current="step"]'))
		.toHaveText(new RegExp(name + '\\s*' + status), { timeout: 1000 });
	// Exactly the stages before this one are done.
	const names = ['Application', 'Interview link', 'Interview'];
	const done = progress(page).getByRole('listitem').filter({ hasText: 'Completed' });
	await expect.soft(done).toHaveText(
		names.slice(0, names.indexOf(name)).map((before) => new RegExp(`Completed\\s*${before}\\s*$`)),
		{ timeout: 1000 }
	);
}

/** WCAG contrast of `el`'s text on its own background, or of its focus outline on the dark plot. */
function contrastOf(el: Element, part: 'text' | 'outline'): number {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	const luminance = (color: string) => {
		// A see-through colour is painted over the plot, as on the page.
		for (const fill of ['#121217', color]) {
			context.fillStyle = fill;
			context.fillRect(0, 0, 1, 1);
		}
		const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
			const c = value / 255;
			return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const style = getComputedStyle(el);
	const pair =
		part === 'text' ? [style.color, style.backgroundColor] : [style.outlineColor, '#121217'];
	const [light, dark] = pair.map(luminance).sort((a, b) => b - a);
	return (light + 0.05) / (dark + 0.05);
}

/** Play and Pause stay readable, and every control on the dark plot shows its focus outline. */
async function expectReadableReplay(page: Page, isMobile: boolean, sample = false): Promise<void> {
	const stage = page.locator('[data-stage]');
	// Two layouts until the page runs in the browser, then one.
	await expect(stage).toHaveCount(1);
	for (const name of [sample ? 'Play retry' : 'Replay', 'Pause', sample ? 'Play retry' : 'Play']) {
		const button = stage.getByRole('button', { name, exact: true });
		const readable = async (state: string) =>
			expect(await button.evaluate(contrastOf, 'text'), `${name} ${state}`).toBeGreaterThanOrEqual(
				4.5
			);
		await readable('at rest or after a press');
		if (!isMobile) {
			await button.hover();
			await readable('on hover');
		}
		await button.focus();
		await readable('on focus');
		if (isMobile) await button.tap();
		else await button.click();
	}
	await stage.getByRole('button', { name: 'Pause', exact: true }).click();
	// Past the first event no control is disabled.
	await stage.getByRole('button', { name: 'Next event' }).click();

	// After a key press the browser also shows the outline for a focus set by a script.
	await page.keyboard.press('Tab');
	const controls = await stage.locator('button:enabled, input[type=range]').all();
	expect(controls.length).toBeGreaterThanOrEqual(isMobile ? 6 : 15);
	for (const control of controls) {
		await control.focus();
		// The slider is invisible; the bar around it carries its outline.
		const slider = (await control.getAttribute('type')) === 'range';
		const outlined = slider ? control.locator('..') : control;
		const name = await control.evaluate((el) => el.getAttribute('aria-label') ?? el.textContent);
		await expect(outlined, name ?? '').toHaveCSS('outline', /2px/);
		await expect(outlined, name ?? '').toHaveCSS('outline-style', 'solid');
		expect(
			await outlined.evaluate(contrastOf, 'outline'),
			`outline of ${name}`
		).toBeGreaterThanOrEqual(3);
	}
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
		await expectStage(page, 'Interview link', 'Application received');
	});

	await test.step('start the screening: the typing indicator shows until the first words', async () => {
		// Mock mode replays the first question 60–150 ms after Start; a paused clock holds it.
		await page.clock.install();
		await page.goto(`/s/${INVITED_TOKEN}`);
		await expectStage(page, 'Interview link', 'Introduction');
		const start = page.getByRole('button', { name: 'Start screening' });
		await expect(start).toBeEnabled();
		await page.clock.pauseAt(Date.now() + 60_000);
		await start.click();
		await expectStage(page, 'Interview', 'In progress');

		const typing = page.getByRole('status', {
			name: 'The interviewer is preparing your first question'
		});
		const log = page.getByRole('log');
		await expect(typing).toBeVisible();
		await expect(page.getByText('Preparing your first question…')).toBeVisible();
		await expect(log.locator('[data-message]')).toHaveCount(0);

		await page.clock.resume();
		await expect(log.locator('[data-message]').first()).not.toBeEmpty();
		await expect(typing).toBeHidden();
	});

	const answer = page.getByLabel('Your answer');
	const send = page.getByRole('button', { name: 'Send answer' });
	const done = page.getByRole('heading', { name: 'Interview complete' });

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
		await expectStage(page, 'Interview', 'Finished');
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
		await expect(page.locator('#criterion-frontend_depth')).toContainText('4 / 5');
		await expect(page.locator('#criterion-communication')).toBeVisible();
		const insightsTab = page.getByRole('tab', { name: 'Insights' });
		if (await insightsTab.isVisible()) await insightsTab.click();
		await expect(page.getByRole('region', { name: 'Answer authenticity' })).toContainText(
			'Likely concern'
		);
	});

	await test.step('replay the run up to the authenticity node', async () => {
		await page.goto(`/dashboard/runs/${SUCCEEDED_RUN_ID}`);
		await expect(page.getByText('Event 50 / 50')).toBeVisible();
		await expect(page.getByRole('radiogroup', { name: 'View mode' })).toBeVisible();
		await expectNoHorizontalScroll(page);
		if ((page.viewportSize()?.width ?? 1280) >= 1024) {
			await expect(
				page.getByRole('button', {
					name: 'Step 08 Check authenticity Passed, AI step',
					exact: true
				})
			).toBeVisible();
			return;
		}
		await page.getByRole('button', { name: 'All events' }).tap();
		const events = page.getByRole('dialog', { name: 'All events' });
		await events.getByRole('button', { name: /^08 Check authenticity Passed$/ }).tap();
		await events
			.getByRole('button', { name: /Check authenticity finished/ })
			.first()
			.tap();
		await expect(events).toHaveCount(0);
		await expect(page.getByRole('region', { name: 'Step detail' })).toContainText(
			'Check authenticity'
		);
	});
});

test('a voice application: play a spoken answer and read the Spoken English card', async ({
	page
}) => {
	await page.goto(`/dashboard/applications/${VOICE_APPLICATION_ID}`);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`/dashboard/applications/${VOICE_APPLICATION_ID}$`));

	await expect(page.getByText('Typed · Chose to type')).toBeVisible();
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

	const insightsTab = page.getByRole('tab', { name: 'Insights' });
	if (await insightsTab.isVisible()) await insightsTab.click();
	await expect(page.getByText('Advisory only · No impact on the score')).toBeVisible();
	const card = page.getByRole('region', { name: 'Spoken English' });
	await expect(card).toContainText('132 wpm');
	await expect(card).toContainText('3 spoken, 1 typed · English');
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

	const jump = page.getByRole('link', { name: /Jump to answer/ }).first();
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
	await expect(page.getByRole('button', { name: 'Use demo password' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Copy demo password' })).toHaveCount(0);

	await page.goto(`/apply/${JOB_ID}`);
	await expect(page.getByRole('heading', { name: 'Your details' })).toBeVisible();
	await expect(page.getByText(/This is a public demo/)).toHaveCount(0);
});

test('the nine-step replay grid leaves the last empty cell clear', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/dashboard/runs/' + SUCCEEDED_RUN_ID);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await page.getByRole('button', { name: 'All events' }).click();
	const grid = page.getByRole('dialog', { name: 'All events' }).locator('[data-step-grid]');
	await expect(grid.locator(':scope > li')).toHaveCount(9);
	await expect(grid).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('the run replay keeps readable buttons and a visible focus outline', async ({
	page,
	isMobile
}, testInfo) => {
	await page.goto(`/dashboard/runs/${SUCCEEDED_RUN_ID}`);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByText('Event 50 / 50')).toBeVisible();
	await expectReadableReplay(page, isMobile);

	await page.getByRole('button', { name: 'All events' }).press('Enter');
	const events = page.getByRole('dialog', { name: 'All events' });
	const close = events.getByRole('button', { name: 'Close' });
	await close.focus();
	await expect(close).toHaveCSS('outline', /2px/);
	await expect(close).toHaveCSS('outline-style', 'solid');
	await page.screenshot({ path: testInfo.outputPath('all-events-close.png') });
	// The sheet's header is dark on phones and white on desktop.
	const header = events.getByRole('heading', { name: 'All events' }).locator('..');
	await expect(header).toHaveCSS(
		'background-color',
		isMobile ? 'rgb(18, 18, 23)' : 'rgb(255, 255, 255)'
	);
	if (isMobile) expect(await close.evaluate(contrastOf, 'outline')).toBeGreaterThanOrEqual(3);
	else await expect(close).toHaveCSS('outline-color', 'rgb(84, 35, 231)');
});

/** Project the SVG endpoints into the same browser coordinates as the step shapes. */
async function mapLineErrors(dialog: ReturnType<Page['locator']>) {
	return dialog.evaluate((root) => {
		const ids = [
			'planner',
			'plan_check',
			'interviewer',
			'judge',
			'guard',
			'scorer',
			'evidence_check',
			'authenticity',
			'fluency',
			'recruiter_gate'
		];
		const shapes = [...root.querySelectorAll('[data-steps] [data-kind]')];
		const paths = [...root.querySelectorAll<SVGPathElement>('path[data-edge]')];
		return ids.slice(1).flatMap((id, i) => {
			const edge = ids[i] + '>' + id;
			const path = paths.find((path) => path.dataset.edge === edge);
			const matrix = path?.getScreenCTM();
			if (!path || !matrix) return [edge + ' missing'];
			const start = path.getPointAtLength(0).matrixTransform(matrix);
			const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(matrix);
			const a = shapes[i].getBoundingClientRect();
			const b = shapes[i + 1].getBoundingClientRect();
			const centerX = (rect: DOMRect) => rect.left + rect.width / 2;
			const centerY = (rect: DOMRect) => rect.top + rect.height / 2;
			const right = i % 4 === 0;
			const distances =
				i % 2 === 1
					? [
							Math.hypot(start.x - centerX(a), start.y - a.bottom),
							Math.hypot(end.x - centerX(b), end.y - b.top)
						]
					: [
							Math.hypot(start.x - (right ? a.right : a.left), start.y - centerY(a)),
							Math.hypot(end.x - (right ? b.left : b.right), end.y - centerY(b))
						];
			return distances.every((distance) => distance <= 4) && path.hasAttribute('marker-end')
				? []
				: [`${edge}: endpoint distances ${distances.map(Math.round).join(', ')}px`];
		});
	});
}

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

	test.describe('Swiss replay', () => {
		test.use({ reducedMotion: 'reduce', hasTouch: true });
		for (const [width, height, scale] of [
			[320, 568, 1],
			[390, 844, 1],
			[360, 740, 1],
			[430, 932, 1],
			[768, 900, 1],
			[568, 320, 1],
			[320, 568, 2],
			[390, 844, 2],
			[1440, 900, 1]
		]) {
			test(`replay at ${width}x${height} text x${scale}`, async ({ page }, info) => {
				test.skip(info.project.name !== 'desktop', 'uses explicit viewports');
				await page.setViewportSize({ width, height });
				await page.goto(base);
				const stage = page.locator('[data-stage]');
				await expect(stage).toHaveCount(1);
				if (scale === 2)
					await stage.evaluate((root) => {
						const sizes = Array.from(
							root.querySelectorAll<HTMLElement>('*'),
							(el) => [el, parseFloat(getComputedStyle(el).fontSize)] as const
						);
						for (const [el, size] of sizes) el.style.fontSize = size * 2 + 'px';
					});
				await page.getByRole('link', { name: 'Replay the check' }).tap();
				await expect(stage.getByText('Event 10 / 15')).toBeInViewport();
				const shot = async (name: string) =>
					page.screenshot({ path: info.outputPath(name + '.png') });
				await shot('mismatch');
				if (process.env.AXE_PATH) {
					await page.addScriptTag({ path: process.env.AXE_PATH });
					const violations = await page.evaluate(
						async () => (await Reflect.get(window, 'axe').run('[data-stage]')).violations
					);
					expect.soft(violations).toEqual([]);
				}
				const card = stage.getByRole('region', { name: 'Step detail' });
				const restart = stage.getByRole('button', { name: 'Restart' });
				const checkCard = async () => {
					await expectNoHorizontalScroll(page);
					const box = await card.boundingBox();
					expect
						.soft((await restart.boundingBox())!.y)
						.toBeGreaterThanOrEqual(box!.y + box!.height);
				};
				if (width < 1024) await checkCard();
				if (width === 320 && scale === 1) await expect(card).toBeInViewport({ ratio: 1 });
				await expectNoHorizontalScroll(page);
				expect.soft(await card.innerText()).toContain('The quote didn’t match. Watch the retry.');
				expect.soft(await card.innerText()).toContain('Step 07');
				expect.soft(await stage.getByRole('button', { name: 'Play retry' }).count()).toBe(1);
				const all = stage.getByRole('button', { name: 'All events' });
				await all.press('Enter');
				const dialog = page.getByRole('dialog', { name: 'All events' });
				await expect(dialog).toBeVisible();
				if (scale === 2) {
					await dialog.evaluate((root) => {
						const sizes = Array.from(
							root.querySelectorAll<HTMLElement>('*'),
							(el) => [el, parseFloat(getComputedStyle(el).fontSize)] as const
						);
						for (const [el, size] of sizes) el.style.fontSize = size * 2 + 'px';
					});
					expect
						.soft(
							await dialog.evaluate((root) =>
								[...root.querySelectorAll<HTMLElement>('[data-steps] span, [data-events] span')]
									.filter(
										(el) =>
											el.clientWidth &&
											!el.classList.contains('sr-only') &&
											(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
									)
									.map((el) => el.textContent)
							)
						)
						.toEqual([]);
				}
				await shot('steps');
				const desktop = width >= 1024;
				const nodes = dialog.locator(desktop ? '[data-step-grid] button' : '[data-steps] button');
				const rows = dialog.locator('[data-events] button');
				const headingName = desktop ? 'Check evidence · 2 events' : '07 · Check evidence';
				await expect
					.soft(dialog.getByRole('heading', { name: headingName }))
					.toBeVisible({ timeout: 1000 });
				await expect.soft(rows).toHaveCount(2, { timeout: 1000 });
				if ((await rows.count()) === 2) {
					await expect(rows.first()).toContainText('Event 10');
					await expect(rows.last()).toContainText('Event 12');
				}
				if (desktop) {
					await expect
						.soft(dialog.locator('[data-step-grid]'))
						.toHaveCSS('grid-template-columns', /^\S+px \S+px$/, { timeout: 1000 });
					await expect
						.soft(nodes.nth(6))
						.toHaveCSS('background-color', 'rgb(255, 194, 51)', { timeout: 1000 });
					await expect
						.soft(dialog.getByRole('button', { name: 'Steps', exact: true }))
						.toHaveCSS('border-bottom-color', 'rgb(84, 35, 231)', { timeout: 1000 });
				} else {
					for (const node of await nodes.all()) {
						const label = (await node.getAttribute('title'))!.split(' · ')[0];
						expect.soft((await node.getByText(label).boundingBox())!.width).toBeGreaterThan(1);
					}
					expect.soft(await nodes.locator('[data-kind="ai"]').count()).toBe(6);
					expect.soft(await nodes.locator('[data-kind="code"]').count()).toBe(3);
					expect.soft(await nodes.locator('[data-kind="human"]').count()).toBe(1);
					for (const [label, edge] of [
						['Follow-up 05 → 03', 'guard>interviewer'],
						['Retry 07 → 06', 'evidence_check>scorer']
					]) {
						await expect
							.soft(dialog.getByText(label, { exact: true }))
							.toBeVisible({ timeout: 1000 });
						await expect
							.soft(dialog.locator(`path[data-edge="${edge}"]`))
							.toHaveCount(0, { timeout: 1000 });
					}
					const highlight = dialog.locator('[data-active-edge]');
					await expect(highlight).toHaveCount(1);
					await expect(highlight).toHaveAttribute('data-active-edge', 'scorer>evidence_check');
					await expect(highlight).toHaveCSS('transition-duration', '0s');
					if (width === 320 || width === 390) {
						await expect.soft.poll(() => mapLineErrors(dialog), { timeout: 1200 }).toEqual([]);
					}
				}
				if (process.env.AXE_PATH) {
					const violations = await page.evaluate(async () => {
						const axe = Reflect.get(window, 'axe');
						return (await axe.run('dialog[open]')).violations;
					});
					expect.soft(violations).toEqual([]);
				}
				expect.soft(await dialog.evaluate((d) => d.scrollTop)).toBe(0);
				await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
				await expect(nodes).toHaveCount(10);
				await expect(nodes.nth(6)).toBeInViewport({ ratio: 1 });
				expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
				const showFull = dialog.getByRole('button', {
					name: desktop ? 'Show all' : 'All 15 events'
				});
				if (!desktop) await expect.soft(showFull).toBeVisible({ timeout: 1000 });
				if (await showFull.count()) {
					await showFull.press('Enter');
					await expect(dialog.getByRole('heading', { name: 'Event history' })).toBeFocused();
					await expect(rows).toHaveCount(15);
					await page.keyboard.press('Escape');
					await all.press('Enter');
				}
				await expectNoHorizontalScroll(page);
				if (width >= 1024) {
					await dialog.getByRole('button', { name: 'History', exact: true }).click();
					await expect(dialog.locator('[data-events] button')).toHaveCount(15);
					await dialog.getByRole('button', { name: 'Steps', exact: true }).click();
				}
				if (desktop) {
					await nodes.nth(5).press('Enter');
					await expect(
						dialog.getByRole('heading', { name: 'Score answers · 2 events' })
					).toBeVisible();
					await expect(dialog.getByRole('button', { name: 'Steps', exact: true })).toHaveAttribute(
						'aria-pressed',
						'true'
					);
				}
				await nodes.nth(6).tap();
				await expect(dialog.locator('[data-events] button')).toHaveCount(2);
				const first = dialog.locator('[data-events] button').first();
				expect.soft(await first.innerText()).toMatch(/Event 10\s+Step 07/);
				await expect.soft(first).toBeInViewport({ timeout: 1000 });
				await expect.soft(first).toBeFocused({ timeout: 1000 });
				const heading = dialog.getByRole('heading', { name: headingName });
				const header = dialog.getByRole('heading', { name: 'All events' }).locator('..');
				const bounds = (await header.boundingBox())!;
				expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bounds.y + bounds.height);
				await shot('filtered');
				await dialog.getByRole('button', { name: /Verified/ }).tap();
				await expect(card).toContainText('Verified');
				await expect(card).toContainText('Step 07');
				await expect(stage).toContainText('Event 12 / 15');
				await all.press('Enter');
				await dialog.getByRole('button', { name: 'Current event' }).press('Enter');
				const active = dialog.locator('[data-events] [aria-current]');
				await expect(active).toBeFocused();
				await expect(active).toBeInViewport();
				await shot('history');
				if (width === 390 && scale === 1) {
					for (const [event, edge] of [
						[6, 'guard>interviewer'],
						[11, 'evidence_check>scorer']
					] as const) {
						await rows.nth(event - 1).press('Enter');
						await all.press('Enter');
						const highlight = dialog.locator('span[data-active-edge]');
						await expect(highlight).toHaveCount(1);
						await expect(highlight).toHaveAttribute('data-active-edge', edge);
						await expect(highlight).toHaveCSS('transition-duration', '0s');
						await expect(highlight).toHaveCSS('color', 'rgb(255, 194, 51)');
						await dialog.getByRole('button', { name: 'Current event' }).press('Enter');
					}
				}
				await page.keyboard.press('Escape');
				await expect(all).toBeFocused();
				await all.press('Enter');
				await dialog.getByRole('button', { name: 'Close' }).press('Enter');
				await expect(all).toBeFocused();
				if (width >= 1024) return;
				await restart.tap();
				for (let i = 1; i <= 15; i++) {
					await expect(stage).toContainText(`Event ${i} / 15`);
					await expect(stage.locator('[data-film] > div')).toHaveCount(3);
					await checkCard();
					if (i === 15) break;
					for (const [type, x] of [
						['touchstart', 210],
						['touchend', 90]
					] as const) {
						const point = { identifier: 1, clientX: x, clientY: 100 };
						await card.dispatchEvent(type, {
							touches: type === 'touchstart' ? [point] : [],
							changedTouches: [point]
						});
					}
				}
				await stage.getByRole('button', { name: 'Replay', exact: true }).press('Enter');
				await expect(stage).toContainText('Event 1 / 15');
				await stage.getByRole('button', { name: 'Pause' }).press('Enter');
			});
		}
	});

	test('phone All events uses explicit arrowhead fills matching the strokes', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(base);
		await page.getByRole('button', { name: 'All events' }).click();
		const map = page.getByRole('dialog', { name: 'All events' });
		const edges = map.locator('path[data-edge][marker-end]');
		await expect.poll(() => edges.count()).toBeGreaterThan(0);
		expect(
			await edges.evaluateAll((paths) =>
				paths.map((path) => {
					const id = path.getAttribute('marker-end')!.slice(5, -1);
					const arrowhead = document.getElementById(id)!.querySelector('path')!;
					return getComputedStyle(arrowhead).fill === getComputedStyle(path).stroke;
				})
			)
		).not.toContain(false);
		expect(await map.locator('marker path[fill="context-stroke"]').count()).toBe(0);
		expect(await map.locator('marker').count()).toBe(3);
	});

	test.describe('Swiss home', () => {
		test.use({ hasTouch: true, reducedMotion: 'reduce' });

		for (const [width, height, scale] of [
			[1440, 900, 1],
			[390, 844, 1],
			[320, 568, 1],
			[360, 740, 1],
			[430, 932, 1],
			[768, 900, 1],
			[568, 320, 1],
			[390, 844, 2],
			[320, 568, 2]
		]) {
			test(`home at ${width}x${height} text x${scale}`, async ({ page }, info) => {
				test.skip(info.project.name !== 'desktop', 'uses explicit viewports');
				await page.setViewportSize({ width, height });
				await page.goto(base);
				await page.evaluate(() => document.fonts.ready);
				const scaleText = () =>
					page.evaluate((factor) => {
						const sizes = [...document.querySelectorAll<HTMLElement>('body *')].map(
							(el) => [el, parseFloat(getComputedStyle(el).fontSize)] as const
						);
						for (const [el, size] of sizes) el.style.fontSize = size * factor + 'px';
					}, scale);
				if (scale === 2) await scaleText();
				await expectNoHorizontalScroll(page);
				await page.screenshot({ path: info.outputPath('home.png') });
				const banner = page.getByRole('banner');
				const desktop = width >= 1024;
				const nav = banner.getByRole('navigation');
				const signIn = banner.getByRole('link', { name: 'Sign in' });
				await expect.soft(banner.getByRole('button', { name: 'Menu' })).toHaveCount(0);
				const labels = desktop
					? ['Sample review', 'How it’s built', 'Code']
					: ['Review', 'How it works', 'Code'];
				const navLinks = nav.getByRole('link');
				const navNames = desktop ? [...labels, 'Sign in'] : labels;
				await expect(navLinks).toHaveCount(navNames.length);
				for (const [index, name] of navNames.entries()) {
					await expect(navLinks.nth(index)).toHaveAccessibleName(name);
				}
				if (!desktop) {
					const signInBox = (await signIn.boundingBox())!;
					expect(signInBox.height).toBeGreaterThanOrEqual(44);
					expect(signInBox.width).toBeGreaterThanOrEqual(44);
					expect((await nav.boundingBox())!.y).toBeGreaterThanOrEqual(
						signInBox.y + signInBox.height
					);
					await expect.soft(signIn).toHaveCSS('text-decoration-line', 'underline');
				}
				const description = page.getByText('Apply with a sample CV and answer by chat or voice.', {
					exact: true
				});
				const positions = await description.evaluate((el) => {
					const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
					const range = document.createRange();
					const words = [];
					for (let node = walker.nextNode(); node; node = walker.nextNode()) {
						for (const match of (node.textContent ?? '').matchAll(/chat|or(?=\s+voice)|voice/g)) {
							range.setStart(node, match.index);
							range.setEnd(node, match.index + match[0].length);
							words.push(range.getBoundingClientRect().y);
						}
					}
					return words;
				});
				expect(positions).toHaveLength(3);
				expect.soft(new Set(positions).size).toBe(1);
				const review = nav.getByRole('link', { name: labels[0], exact: true });
				await expect(review.locator('> span').last()).toHaveCSS(
					'background-color',
					'rgb(238, 218, 255)'
				);
				await page.keyboard.press('Tab');
				await review.focus();
				await expect(review).toHaveCSS('outline-style', 'solid');
				await expect(review.locator('> span').last()).toHaveCSS('transform', 'none');
				if ([320, 390, 1440].includes(width)) {
					if (process.env.AXE_PATH) await page.addScriptTag({ path: process.env.AXE_PATH });
					const axe = async () => {
						if (!process.env.AXE_PATH || scale !== 1) return;
						expect
							.soft(
								await page.evaluate(
									async () =>
										(
											await Reflect.get(window, 'axe').run({
												runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
											})
										).violations
								)
							)
							.toEqual([]);
					};
					await axe();
					await signIn.tap();
					const dialog = page.getByRole('dialog', { name: 'Sign in' });
					await expect(dialog).toBeVisible();
					expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
					await page.screenshot({ path: info.outputPath('sign-in-dialog.png') });
					await axe();
					await page.keyboard.press('Escape');
					await expect(signIn).toBeFocused();
				}
				await page.goto(base + '/dashboard/login');
				if (scale === 2) await scaleText();
				await expectNoHorizontalScroll(page);
				await page.screenshot({ path: info.outputPath('sign-in-page.png') });
			});
		}

		test('home quote returns to the System design row by touch and keyboard', async ({
			page
		}, info) => {
			await page.setViewportSize({ width: 390, height: 844 });
			await page.goto(base);
			const row = page.getByRole('row', { name: /System design/ });
			await expect(row.getByRole('cell', { name: '4/5' })).toBeVisible();
			const see = row.getByRole('link', { name: /see .*quote.*system design/i });
			await expect(see).toHaveText('See quote');
			await expect(page.getByText('View the evidence')).toHaveCount(0);
			const back = page.getByRole('link', { name: 'Back to System design' });
			await expect(back).toBeHidden();
			for (const method of ['touch', 'keyboard']) {
				await page.emulateMedia({ reducedMotion: method === 'touch' ? 'reduce' : 'no-preference' });
				if (method === 'touch') await see.tap();
				else await see.press('Enter');
				const quote = page.locator('#excerpt blockquote');
				await expect(quote).toBeFocused();
				await expect(quote).toBeInViewport();
				await expect(quote).toContainText('sequential scan');
				await expect(quote).toHaveCSS(
					'animation-name',
					method === 'touch' ? 'none' : /highlight-quote/
				);
				await expect(quote).toHaveCSS('opacity', '1');
				await expect(back).toBeVisible();
				await page.screenshot({ path: info.outputPath(`quote-${method}.png`) });
				if (method === 'touch') await back.tap();
				else {
					await page.keyboard.press('Tab');
					await expect(back).toBeFocused();
					await page.keyboard.press('Enter');
				}
				await expect(see).toBeFocused();
				// The smooth scroll passes the row on its way, so measure where it ends.
				let last = NaN;
				await expect
					.poll(async () => {
						const y = await page.evaluate(() => window.scrollY);
						const still = y === last;
						last = y;
						return still;
					})
					.toBe(true);
				await expect(row).toBeInViewport({ ratio: 1 });
			}
		});

		test('home demo role cards have a single full-card touch action', async ({ page }) => {
			await page.setViewportSize({ width: 390, height: 844 });
			await page.goto(base);
			await page.getByRole('link', { name: 'Try the demo' }).tap();
			await expect(page.locator('#demo')).toBeInViewport();
			const review = page.getByRole('heading', { name: 'Review an interview' });
			const apply = page.getByRole('heading', { name: 'Try an interview' });
			for (const heading of [review, apply]) {
				const card = heading.locator('xpath=../..');
				const action = card.getByRole('link').or(card.getByRole('button'));
				await expect(action).toHaveCount(1);
				await expect(action).toHaveCSS('text-decoration-line', 'underline');
				expect((await action.boundingBox())!.y).toBeGreaterThan((await heading.boundingBox())!.y);
			}
			const dialog = page.getByRole('dialog', { name: 'Sign in' });
			await review.scrollIntoViewIfNeeded();
			await page.touchscreen.tap(
				...(await review.boundingBox().then((box) => [box!.x + 2, box!.y + 2] as const))
			);
			await expect(dialog).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(page.locator('#demo').getByRole('link', { name: 'Sign in' })).toBeFocused();
			await apply.scrollIntoViewIfNeeded();
			await page.touchscreen.tap(
				...(await apply.boundingBox().then((box) => [box!.x + 2, box!.y + 2] as const))
			);
			await expect(page).toHaveURL(base + '/apply/' + JOB_ID);
		});
	});
	test('replays See quote without using its Back link', async ({ page }) => {
		await page.goto(base);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		const see = page.getByRole('link', { name: /see .*quote.*system design/i });
		const quote = page.locator('#system-design-quote');
		await quote.evaluate((element) => {
			element.addEventListener('animationstart', () => {
				element.dataset.starts = String(Number(element.dataset.starts ?? 0) + 1);
			});
		});
		await see.press('Enter');
		await expect(quote).toHaveAttribute('data-starts', '1', { timeout: 1000 });
		await quote.evaluate(async (element) => {
			await Promise.all(element.getAnimations().map((animation) => animation.finished));
		});
		await see.press('Enter');
		await expect(quote).toHaveAttribute('data-starts', '2', { timeout: 1000 });
		await expect(quote).toBeFocused();
	});

	test('a fresh visitor signs in with the shown demo password', async ({ page, context }) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
		await page.goto(`${base}/dashboard/login`);

		const card = page.getByRole('heading', { name: 'Demo access' }).locator('..');
		await expect(card).toContainText('This is a public demo. Sign in with the password below.');
		const shown = await card.getByTestId('demo-password').innerText();
		expect(shown).toBe(PASSWORD);

		const copy = card.getByRole('button', { name: 'Copy demo password' });
		await copy.click();
		await expect(copy).toContainText('Copied');
		await expect(card.locator('[aria-live="polite"]')).not.toBeEmpty();
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(PASSWORD);

		const field = page.getByLabel('Password', { exact: true });
		await expect(field).toBeEmpty();
		await card.getByRole('button', { name: 'Use demo password' }).click();
		await expect(field).toHaveValue(shown);
		await expect(card).toContainText('Password filled. Select Sign in to continue.');
		await field.fill('edited');
		await expect.soft(card).not.toContainText('Password filled.', { timeout: 500 });
		await card.getByRole('button', { name: 'Use demo password' }).click();
		await expect(page).toHaveURL(base + '/dashboard/login');
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
	});

	const HERO = 'From answer to evidence.';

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
		await expect(page.getByRole('link', { name: 'Start application' })).toHaveAttribute(
			'href',
			`/apply/${JOB_ID}`
		);
		const field = dialog.getByLabel('Password', { exact: true });
		await expect(field).toBeFocused();
		await expect(dialog.getByTestId('demo-password')).toHaveText(PASSWORD);
		await expect(dialog.getByRole('button', { name: 'Copy demo password' })).toBeVisible();

		await expect(field).toBeEmpty();
		await dialog.getByRole('button', { name: 'Use demo password' }).click();
		await expect(field).toHaveValue(PASSWORD);
		await expect(dialog).toContainText('Password filled. Select Sign in to continue.');
		await field.fill('edited');
		await expect.soft(dialog).not.toContainText('Password filled.', { timeout: 500 });
		await dialog.getByRole('button', { name: 'Use demo password' }).click();
		await expect(dialog).toBeVisible();
		await dialog.getByRole('button', { name: 'Show password' }).click();
		await expect(field).toHaveAttribute('type', 'text');
		await dialog.getByRole('button', { name: 'Hide password' }).click();
		await expect(field).toHaveAttribute('type', 'password');
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Jobs' })).toBeVisible();
		await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
	});

	test('a wrong password shows the error in the dialog and stays on /', async ({ page }) => {
		const { dialog } = await openSignIn(page);
		const field = dialog.getByLabel('Password', { exact: true });
		await expect(field).toHaveCSS('border-color', 'rgb(108, 108, 137)');
		await field.fill('not-the-password');
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(dialog.getByRole('alert')).toHaveText('That password is not correct.');
		await expect(field).toHaveAttribute('aria-invalid', 'true');
		await expect(field).toHaveCSS('border-color', 'rgb(240, 98, 79)');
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

	test('the ticket and password controls fit the smallest phone', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		const { dialog } = await openSignIn(page);
		await expect(dialog.getByRole('button', { name: 'Sign in' })).toBeInViewport();
		expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	});
	test('a Ctrl-click on "Sign in" still follows the link', async ({ page, context }) => {
		await page.goto(`${base}/`);
		const opened = context.waitForEvent('page');
		await page
			.getByRole('banner')
			.getByRole('link', { name: 'Sign in' })
			.click({ modifiers: ['ControlOrMeta'] });
		const tab = await opened;
		await expect(tab).toHaveURL(base + '/dashboard/login');
		await expect(page.getByRole('dialog')).toBeHidden();
	});

	test('signing out returns to the landing', async ({ page }) => {
		const { dialog } = await openSignIn(page);
		await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await dialog.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);

		const menu = page.getByRole('button', { name: 'Menu' });
		if (await menu.isVisible()) await menu.click();
		await page.getByRole('button', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(`${base}/`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(HERO);
	});

	test('"Replay the check" scrolls to the run and sets #evidence', async ({ page }) => {
		await page.goto(`${base}/`);
		const heading = page.locator('#evidence');
		await expect(heading).not.toBeInViewport();
		await page.getByRole('link', { name: 'Replay the check', exact: true }).click();
		await expect(heading).toBeInViewport();
		await expect(page).toHaveURL(/#evidence$/);
		await expect(page.locator('#evidence')).toBeFocused();
	});

	test('the sample replay keeps readable buttons and a visible focus outline', async ({
		page,
		isMobile
	}) => {
		await page.goto(`${base}/`);
		await expectReadableReplay(page, isMobile, true);
	});

	for (const width of [320, 390, 1280]) {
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

	test('desktop header tabs from the logo through navigation to sign in', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(base);
		const header = page.getByRole('banner');
		await header.getByRole('link', { name: 'Talent Scout' }).focus();
		for (const [name, color] of [
			['Sample review', 'rgb(238, 218, 255)'],
			['How it’s built', 'rgb(255, 223, 246)'],
			['Code', 'rgb(255, 227, 152)'],
			['Sign in', 'rgb(18, 18, 23)']
		]) {
			await page.keyboard.press('Tab');
			const ticket = header.getByRole('link', { name, exact: true });
			await expect(ticket).toBeFocused();
			await expect(ticket).toHaveCSS('outline-style', 'solid');
			const face = ticket.locator('> span');
			await expect(face).toHaveCSS('background-color', color);
			await expect(face).toHaveCSS('mask-image', /radial-gradient/);
			await expect(face).toHaveCSS('transform', /, -4\)$/);
		}
	});

	test('mobile review keeps “comes in.” together', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(base);
		await page.evaluate(() => document.fonts.ready);
		const lines = await page.locator('#review h2').evaluate((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			range.setStart(el.firstChild!, el.textContent!.indexOf('comes'));
			return range.getClientRects().length;
		});
		expect(lines).toBe(1);
	});

	test('desktop pairs the headline with copy and pins the score beside the excerpt', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(base);
		await page.evaluate(() => document.fonts.ready);
		const title = await page.locator('h1').boundingBox();
		const action = await page.getByRole('link', { name: 'Try the demo' }).boundingBox();
		const quote = await page.locator('blockquote').first().boundingBox();
		const score = await page.getByRole('link', { name: 'Replay the check' }).boundingBox();
		expect(action!.x).toBeGreaterThanOrEqual(title!.x + title!.width);
		expect(score!.x).toBeGreaterThan(quote!.x + quote!.width);
		const notes = await page.getByText('Weighted by your rubric').boundingBox();
		expect(Math.abs(notes!.x - 950)).toBeLessThan(5);
		const logo = page.getByText('Talent Scout', { exact: true }).first();
		const size = () => logo.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
		const normal = await size();
		await page.goto(base + '/dashboard/login');
		expect(await size()).toBeGreaterThan(normal);
	});

	test('mobile home navigation follows section links by keyboard', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(base);
		const banner = page.getByRole('banner');
		await banner.getByRole('link', { name: 'Talent Scout' }).focus();
		for (const name of ['Sign in', 'Review', 'How it works', 'Code']) {
			await page.keyboard.press('Tab');
			await expect(banner.getByRole('link', { name, exact: true })).toBeFocused();
		}
		await banner.getByRole('link', { name: 'Review' }).press('Enter');
		await expect(page).toHaveURL(/#review$/);
		await expect(page.locator('#review')).toBeFocused();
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
		await expect(page.locator('input[name="cv"]')).toHaveAccessibleDescription(
			/This is a public demo/
		);
		await expect(page.getByRole('button', { name: /sample cv/i })).toHaveCount(0);
	});
});

test.describe('job description', () => {
	// Served by `fake-api.ts` behind the real-API preview; the mock fixtures have one short JD.
	const LONG_JD = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e01`;
	const SHORT_JD = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e02`;
	const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;
	const toggle = (page: Page) => page.getByRole('button', { name: /Show (full description|less)/ });
	const applyLink = (page: Page) => page.getByRole('link', { name: 'Go to application' });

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

	test('on a phone Go to application, under a long JD, reaches the form', async ({ page }) => {
		test.skip(!isPhone(page), 'the link is for screens below 1024px');
		await page.goto(LONG_JD);
		await applyLink(page).click();
		await expect(page.getByLabel('Full name')).toBeInViewport();
		await expect(page.getByLabel('Full name')).toBeFocused();
		await expectNoHorizontalScroll(page);
	});

	test('on desktop the form sits beside the JD, without the link', async ({ page }) => {
		test.skip(isPhone(page), 'two columns from 1024px');
		await page.goto(LONG_JD);
		await expect(page.getByLabel('Full name')).toBeInViewport();
		await expect(applyLink(page)).toBeHidden();
	});

	test('a short JD has no toggle or table of contents', async ({ page }) => {
		await page.goto(SHORT_JD);
		await expect(page.getByText('Own frontend quality.')).toBeVisible();
		await expect(page.locator('.md br')).toHaveCount(1);
		await expect(toggle(page)).toHaveCount(0);
		await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0);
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
				// A test can end the track through this handle, as a phone does.
				const track = { stop() {}, onended: null, onmute: null };
				Object.assign(window, { fakeTrack: track });
				return { getTracks: () => [track] };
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
				slices: ReturnType<typeof setInterval> | undefined;
				start(timeslice?: number) {
					this.state = 'recording';
					Object.assign(window, { fakeRecorder: this });
					if (!timeslice) return;
					this.slices = setInterval(
						() => this.ondataavailable?.({ data: new Blob([new Uint8Array(4000)]) }),
						timeslice
					);
				}
				stop() {
					this.state = 'inactive';
					clearInterval(this.slices);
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

		for (const [width, height] of [
			[390, 400],
			[320, 300]
		]) {
			await page.setViewportSize({ width, height });
			const send = page.getByRole('button', { name: 'Send answer' });
			await send.focus();
			await expect(send).toBeInViewport({ ratio: 1 });
			await expect(page.getByTestId('time-left')).toBeInViewport({ ratio: 1 });
			await expectNoHorizontalScroll(page);
		}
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

	/** Counts the contexts. `window.fakeSample` is what the meter reads: 128 is silence. */
	async function fakeAudioContext(page: Page): Promise<void> {
		await page.addInitScript(() => {
			const counted = window as unknown as { audioContexts: number; fakeSample: number };
			counted.audioContexts = 0;
			counted.fakeSample = 0;
			class FakeAudioContext {
				state = 'running';
				constructor() {
					counted.audioContexts++;
				}
				resume() {
					return Promise.resolve();
				}
				createAnalyser() {
					return {
						fftSize: 256,
						getByteTimeDomainData: (data: Uint8Array) => data.fill(counted.fakeSample)
					};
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
	}

	test('at 390x844 a silent microphone is reported while recording goes on', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await fakeAudioContext(page);
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		const hear = (sample: number) =>
			page.evaluate((value) => Object.assign(window, { fakeSample: value }) && undefined, sample);
		await hear(128);
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		const message = page.getByText("We can't hear you. Check your microphone.", { exact: true });
		await expect(page.getByText('0:01 / 2:00')).toBeVisible();
		await expect(message).toHaveCount(0);
		await expect(message).toBeVisible();
		await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible();
		await expectNoHorizontalScroll(page);
		await page.screenshot({ path: 'test-results/voice-silent-390.png', fullPage: true });
		await hear(0);
		await expect(message).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible();
	});

	test('recording and review are announced; the level meter keeps one AudioContext', async ({
		page
	}) => {
		await fakeAudioContext(page);
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		const status = page.getByTestId('voice-status');
		await expect(status).toHaveAttribute('aria-live', 'polite');
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await expect(status).toHaveText('Recording. Tap to stop.');
		await expect(page.getByText('●')).toHaveCSS('color', 'rgb(213, 11, 62)');
		await expect(page.getByText('Recording', { exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Stop recording' })).toHaveCSS(
			'background-color',
			'rgb(213, 11, 62)'
		);
		await expect(page.getByText('0:01 / 2:00')).toBeVisible();
		await expect(page.getByText('0:02 / 2:00')).toBeVisible();
		expect(
			await page.evaluate(() => (window as unknown as { audioContexts: number }).audioContexts)
		).toBe(1);
		await page.getByRole('button', { name: 'Stop recording' }).click();
		await expect(status).toHaveText('Transcript ready. Review it, then send.');
	});

	test('at 390x844 a phone that ends the microphone leaves an answer to send', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await fakeMicrophone(page);
		await startVoice(page, 'Start with voice');
		await page.getByRole('button', { name: 'Start recording your answer' }).click();
		await expect(page.getByText('0:02 / 2:00')).toBeVisible();
		// The iPhone fault: the recorder dies with its track, and `onstop` never comes.
		await page.evaluate(() => {
			const { fakeTrack, fakeRecorder } = window as unknown as {
				fakeTrack: { onended: ((e: Event) => void) | null };
				fakeRecorder: { state: string; slices: number };
			};
			clearInterval(fakeRecorder.slices);
			fakeRecorder.state = 'inactive';
			fakeTrack.onended?.(new Event('ended'));
		});
		// A way on exists already while the page waits and transcribes.
		await expect(page.getByRole('button', { name: 'Transcribing your answer' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Type instead' })).toBeVisible();
		await expect(page.getByTestId('transcript')).toContainText(TRANSCRIPT);
		await expect(page.getByText('The microphone stopped')).toBeVisible();
		await expectNoHorizontalScroll(page);
		await page.screenshot({ path: 'test-results/voice-interrupted-390.png', fullPage: true });
		const form = await sendAnswer(page);
		expect(form.get('audio_id')).toMatch(/^[0-9a-f-]{36}$/);
		expect(entryOf(form)).toMatchObject({ mode: 'spoken' });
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

	test('session: the intro and the composer fit, and Send answer is a 44px target', async ({
		page
	}) => {
		await page.goto(`/s/${INVITED_TOKEN}`);
		await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
		await expectNoHorizontalScroll(page);
		await page.getByRole('button', { name: 'Start screening' }).click();
		const send = page.getByRole('button', { name: 'Send answer' });
		await expect(send).toBeVisible();
		await expect(page.getByText('Your answer', { exact: true })).toBeVisible();
		expect((await send.boundingBox())?.height).toBeGreaterThanOrEqual(44);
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
		const created = await row.locator('td').nth(3).boundingBox();
		if (!box || !created) throw new Error('row is not laid out');
		const strip = await page.evaluate(
			([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href') ?? null,
			[created.x + created.width / 2, box.y + 2]
		);
		expect(strip).toBeNull();
		await page.mouse.click(created.x + created.width / 2, box.y + 2);
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);

		await clickCell(page, row.locator('td').nth(3));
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
			const container = await page.locator('header > div').boundingBox();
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
});

test.describe('Swiss Paper applicant', () => {
	test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');

	// Jobs in `fake-api.ts`; its answer to an application depends on the email address.
	const LONG_TITLE = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e03`;
	const SHORT_JD = `http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e02`;
	const CLOSED_JOB = '/apply/5ab27c91-6e34-4d18-a2f0-9d1c3e5b7a60';
	const CV = {
		name: `${'a-very-long-curriculum-vitae-'.repeat(5)}.pdf`,
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF-1.4 e2e CV')
	};
	const goTo = (page: Page) => page.getByRole('link', { name: 'Go to application' });
	const submit = (page: Page) => page.getByRole('button', { name: 'Submit application' });

	async function box(locator: Locator) {
		const rect = await locator.boundingBox();
		if (!rect) throw new Error('not laid out');
		return { ...rect, right: rect.x + rect.width, bottom: rect.y + rect.height };
	}

	/** Everything a finger can hit, except links inside the description's own text. */
	async function expectTouchTargets(page: Page) {
		const small = await page
			.locator('body :is(a, button, input:not([type=file]), [data-testid=cv-dropzone]):visible')
			.evaluateAll((nodes) =>
				nodes
					.filter((el) => !el.closest('.md'))
					.filter((el) => {
						const { width, height } = el.getBoundingClientRect();
						return width < 44 || height < 44;
					})
					.map((el) => el.outerHTML)
			);
		expect(small).toEqual([]);
	}

	async function expectSwissPage(page: Page) {
		await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
		await expect(page.getByRole('main')).toHaveCSS('background-color', 'rgb(247, 247, 248)');
		await expectNoHorizontalScroll(page);
	}

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		const desktop = width === 1440;

		test(`apply at ${width}x${height} follows the reference`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await page.goto(SHORT_JD);
			const h1 = page.getByRole('heading', { level: 1, name: 'Short JD Engineer' });
			await expect(h1).toBeVisible();
			await expectStage(page, 'Application', 'Form');
			await expect
				.soft(page.locator('.apply-sheet .applicant-clip'))
				.toBeVisible({ timeout: 1000 });
			await expectSwissPage(page);
			const title = await box(h1);
			const role = await box(page.getByRole('region', { name: 'About the role' }));
			const steps = await box(page.getByRole('list', { name: 'What happens next' }));
			const sheet = page.locator('.apply-sheet');
			const form = await box(sheet);
			const lead = page.locator('.md p').first();
			await expect(sheet).toHaveCSS('background-color', 'rgb(255, 255, 255)');
			await expect(lead).toHaveCSS('color', 'rgb(18, 18, 23)');

			expect(role.y).toBeGreaterThanOrEqual(title.bottom);
			expect(steps.y).toBeGreaterThanOrEqual(role.bottom);
			if (desktop) {
				await expect(h1).toHaveCSS('font-size', '79.2px');
				await expect(lead).toHaveCSS('font-size', '23.04px');
				expect(title.x).toBeCloseTo(79.2, 0);
				expect(form.right).toBeCloseTo(1360.8, 0);
				expect(Math.abs(form.width - 480)).toBeLessThanOrEqual(2);
				expect(form.x).toBeGreaterThan(steps.right);
				expect(form.y).toBeGreaterThanOrEqual((await box(progress(page))).bottom + 16);
				await expect(goTo(page)).toBeHidden();
				// Painted behind the white sheet, on the wrapper, so it never tints the form.
				const offset = await page
					.locator('.apply-stack')
					.evaluate((el) => getComputedStyle(el, '::before').backgroundColor);
				expect(offset).toBe('rgb(253, 224, 248)');
			} else {
				await expect(h1).toHaveCSS('font-size', width === 390 ? '40.95px' : '34px');
				await expect(lead).toHaveCSS('font-size', '18px');
				const go = await box(goTo(page));
				expect(go.y).toBeGreaterThanOrEqual(role.bottom);
				expect(steps.y).toBeGreaterThanOrEqual(go.bottom);
				expect(form.y).toBeGreaterThanOrEqual(steps.bottom);
				expect(form.width).toBeCloseTo(width * 0.9, 0);
			}
			for (const text of [
				'Name, email and a PDF.',
				"Start whenever you're ready.",
				'An AI interviewer asks about your experience.',
				'The recruiter decides, not the AI.'
			]) {
				await expect(page.getByText(text)).toBeVisible();
			}
			for (const label of ['Full name', 'Email']) {
				await expect(page.locator('label', { hasText: label })).toHaveCSS('font-size', '16px');
			}
			const fixed = await page
				.locator('body *')
				.evaluateAll(
					(nodes) => nodes.filter((node) => getComputedStyle(node).position === 'fixed').length
				);
			expect(fixed, 'the old Apply bar is gone').toBe(0);
			await expectTouchTargets(page);
		});

		test(`a long title, email and file name fit at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await page.goto(LONG_TITLE);
			await expect(page.getByText('The interview is spoken, in English.')).toBeVisible();
			await expectNoHorizontalScroll(page);
			await submit(page).click();
			await expect(page.getByLabel('Full name')).toBeFocused();
			await expectNoHorizontalScroll(page);
			await page.getByLabel('Full name').fill('Wolfeschlegelsteinhausenbergerdorff');
			await page.getByLabel('Email').fill(`${'long'.repeat(15)}@example.com`);
			await page.locator('input[name="cv"]').setInputFiles(CV);
			await expect(page.getByRole('button', { name: /^Remove / })).toBeVisible();
			await expectTouchTargets(page);
			await expectNoHorizontalScroll(page);
			await submit(page).click();
			await expect(page.getByRole('alert')).toHaveText(
				'You have already applied for this job with this email address.'
			);
			await expectNoHorizontalScroll(page);
			await page.getByLabel('Email').fill('accepted@example.com');
			await submit(page).click();
			await expect(page.getByRole('heading', { name: 'Application received' })).toBeFocused();
			await expectNoHorizontalScroll(page);
		});

		test(`received at ${width}x${height} follows the reference`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			// Exercise typing into the server-rendered form before Svelte hydrates it.
			const hydration = Promise.withResolvers<void>();
			await page.route('**/_app/immutable/entry/start.*.js', async (route) => {
				await hydration.promise;
				await route.continue();
			});
			const name = page.getByLabel('Full name');
			try {
				await page.goto(SHORT_JD, { waitUntil: 'domcontentloaded' });
				await name.fill('Rani Putri');
			} finally {
				hydration.resolve();
			}
			const cv = page.locator('input[name="cv"]');
			await expect(async () => {
				await cv.setInputFiles(CV);
				await expect(page.getByRole('button', { name: /^Remove / })).toBeVisible({
					timeout: 500
				});
			}).toPass({ timeout: 5000 });
			await expect(name).toHaveValue('Rani Putri');
			await page.getByLabel('Email').fill('accepted@example.com');
			await submit(page).click();
			const h1 = page.getByRole('heading', { level: 1, name: 'Application received' });
			await expect(h1).toBeFocused();
			await expect(h1).toBeInViewport({ ratio: 1 });
			await expect(page.getByText('Short JD Engineer', { exact: true })).toBeVisible();
			await expectStage(page, 'Interview link', 'Application received');
			await expect
				.soft(page.locator('.apply-sheet .applicant-clip'))
				.toBeVisible({ timeout: 1000 });
			await expect(page.getByRole('status')).toHaveText(
				'Thanks! Your application was received. The recruiter will send your screening link.'
			);
			await expect(page.getByRole('main').locator('a, button, form')).toHaveCount(0);
			const title = await box(h1);
			const sheet = await box(page.locator('.apply-sheet'));
			if (desktop) expect(Math.abs(sheet.right - 1360.8)).toBeLessThanOrEqual(1);
			else expect(sheet.y).toBeGreaterThan(title.bottom);
			await expectSwissPage(page);
		});

		test(`closed and missing jobs at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await page.goto(CLOSED_JOB);
			await expect(page.getByRole('main').getByRole('status')).toContainText(
				'This job is no longer accepting applications.'
			);
			await expect(page.locator('form')).toHaveCount(0);
			await expect(goTo(page)).toHaveCount(0);
			await expect(progress(page)).toHaveCount(0);
			await expectSwissPage(page);

			await page.goto('/apply/00000000-0000-4000-8000-000000000000');
			await expect(page.getByRole('alert')).toHaveText(
				'This job could not be found. Please check the link you were given.'
			);
			await expectSwissPage(page);
		});
	}

	test('Go to application moves to the form and focuses the first field', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(SHORT_JD);
		await goTo(page).press('Enter');
		await expect(page.getByLabel('Full name')).toBeFocused();
		await expect(page.getByLabel('Full name')).toBeInViewport();
		await expect(page.getByRole('heading', { name: 'Your details' })).toBeInViewport();
	});

	test('touch opens the description and reaches the application with reduced motion', async ({
		browser
	}) => {
		const context = await browser.newContext({
			hasTouch: true,
			isMobile: true,
			viewport: { width: 390, height: 844 },
			reducedMotion: 'reduce'
		});
		try {
			const page = await context.newPage();
			await page.goto(`http://localhost:${REAL_PORT}/apply/0d1c5c3a-2f5e-4c39-9d6b-1f6c2b9a7e01`);
			await page.getByRole('button', { name: 'Show full description' }).tap();
			const less = page.getByRole('button', { name: 'Show less' });
			await expect(less).toHaveAttribute('aria-expanded', 'true');
			await less.tap();
			await goTo(page).tap();
			await expect(page.getByLabel('Full name')).toBeFocused();
			await expect(page.getByLabel('Full name')).toBeInViewport();
		} finally {
			await context.close();
		}
	});

	test('errors keep the typed values and move focus', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(SHORT_JD);
		await page.getByLabel('Full name').fill('Rani Putri');
		await page.getByLabel('Email').fill('nope');
		await submit(page).click();
		await expect(page.getByLabel('Email')).toBeFocused();
		await expect(page.getByRole('alert')).toHaveCount(2);
		await expect(page.getByText('Please attach your CV as a PDF.')).toBeVisible();
		await page.getByLabel('Email').fill('accepted@example.com');
		for (const [file, error] of [
			[{ ...CV, name: 'cv.txt', mimeType: 'text/plain' }, 'Your CV must be a PDF file.'],
			[{ ...CV, buffer: Buffer.alloc(2 * 1024 * 1024 + 1) }, 'Your CV must be 2 MB or smaller.']
		] as const) {
			const input = page.locator('input[name="cv"]');
			await input.setInputFiles(file);
			await submit(page).click();
			await expect(input).toBeFocused();
			await expect(page.getByRole('alert')).toHaveText(error);
			await expect(page.getByLabel('Full name')).toHaveValue('Rani Putri');
			await expect(page.getByLabel('Email')).toHaveValue('accepted@example.com');
		}
		await page.locator('input[name="cv"]').setInputFiles(CV);
		for (const [email, message] of [
			[
				'limited@example.com',
				'We have received too many applications from your network. Please try again later.'
			],
			['closed@example.com', 'This job is no longer accepting applications.'],
			['taken@example.com', 'You have already applied for this job with this email address.']
		]) {
			await page.getByLabel('Email').fill(email);
			await submit(page).click();
			await expect(page.getByRole('alert')).toHaveText(message);
			await expect(page.getByRole('alert')).toBeInViewport();
			await expect(page.locator('[data-form-error]')).toBeFocused();
			await expect(page.getByLabel('Full name')).toHaveValue('Rani Putri');
			await expect(page.getByLabel('Email')).toHaveValue(email);
			await expect(page.getByRole('button', { name: /^Remove / })).toBeVisible();
		}
	});

	test('without JavaScript a refused application keeps the typed values', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto(SHORT_JD);
		await page.getByLabel('Full name').fill('Rani Putri');
		await page.getByLabel('Email').fill('taken@example.com');
		await page.locator('input[name="cv"]').setInputFiles(CV);
		await submit(page).click();
		await expect(page.getByRole('alert')).toContainText('You have already applied');
		await expect(page.getByLabel('Full name')).toHaveValue('Rani Putri');
		await expect(page.getByLabel('Email')).toHaveValue('taken@example.com');
		await context.close();
	});

	test('the form works with the keyboard alone, with a 2px Swiss outline', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(SHORT_JD);
		const outlined = async (locator: Locator) => {
			await expect(locator).toHaveCSS('outline-style', 'solid');
			await expect(locator).toHaveCSS('outline-width', '2px');
			await expect(locator).toHaveCSS('outline-color', 'rgb(84, 35, 231)');
		};
		await page.keyboard.press('Tab');
		await expect(page.getByLabel('Full name')).toBeFocused();
		await outlined(page.getByLabel('Full name'));
		await page.keyboard.type('Rani Putri');
		await page.keyboard.press('Tab');
		await outlined(page.getByLabel('Email'));
		await page.keyboard.type('accepted@example.com');
		await page.keyboard.press('Tab');
		const cv = page.locator('input[name="cv"]');
		await expect(cv).toBeFocused();
		await outlined(page.locator('input[name="cv"] + *'));
		const chooser = page.waitForEvent('filechooser');
		await page.keyboard.press('Enter');
		await (await chooser).setFiles(CV);
		await expect(cv).toBeFocused();
		await outlined(page.locator('input[name="cv"] + *'));
		await page.keyboard.press('Tab');
		await outlined(page.getByRole('button', { name: /^Remove / }));
		await page.keyboard.press('Tab');
		await outlined(submit(page));
		await page.keyboard.press('Enter');
		await expect(page.getByRole('heading', { name: 'Application received' })).toBeFocused();
	});

	// The interview: sessions and pushed events come from `interviewRoute` in `fake-api.ts`.
	const FAKE_API = `http://localhost:${FAKE_API_PORT}`;
	const interview = (kind: string) => `e2e-iv-${kind}-${crypto.randomUUID()}`;
	const sessionUrl = (token: string) => `http://localhost:${REAL_PORT}/s/${token}`;
	const timer = (page: Page) => page.getByTestId('time-left');
	const answer = (page: Page) => page.getByLabel('Your answer');
	const sendButton = (page: Page) => page.getByRole('button', { name: 'Send answer' });
	const push = (page: Page, token: string, event: string, data: object) =>
		expect(async () => {
			const sent = await page.request.post(`${FAKE_API}/__push/${token}`, {
				data: { event, data }
			});
			expect((await sent.json()).open).toBeGreaterThan(0);
		}).toPass();
	const newQuestion = (page: Page, token: string, content: string) =>
		push(page, token, 'message.completed', {
			message: {
				id: crypto.randomUUID(),
				role: 'assistant',
				kind: 'question',
				topic_id: null,
				content,
				created_at: '2026-11-05T14:05:00Z'
			}
		});

	for (const [width, height, scale] of [
		[1440, 900, 1],
		[390, 844, 1],
		[320, 568, 1],
		[360, 720, 1],
		[430, 932, 1],
		[768, 1024, 1],
		[844, 390, 1],
		[320, 568, 2]
	]) {
		test(`applicant fixture evidence at ${width}×${height}, ${scale * 100}% text`, async ({
			page,
			context
		}) => {
			await page.setViewportSize({ width, height });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const output = process.env.APPLICANT_SCREENSHOTS;
			const capture = scale === 1 && [1440, 390, 320].includes(width);
			const record = async (state: string) => {
				await expectNoHorizontalScroll(page);
				if (scale > 1) {
					const overflow = await page.evaluate((scale) => {
						const sizes = Array.from(document.querySelectorAll<HTMLElement>('body *'), (el) => ({
							el,
							size: parseFloat(getComputedStyle(el).fontSize),
							inline: el.style.fontSize
						}));
						for (const { el, size } of sizes) el.style.fontSize = size * scale + 'px';
						const { scrollWidth, clientWidth } = document.documentElement;
						for (const { el, inline } of sizes) el.style.fontSize = inline;
						return scrollWidth - clientWidth;
					}, scale);
					expect.soft(overflow, `${state} at ${scale * 100}% text`).toBeLessThanOrEqual(0);
				}
				if (process.env.AXE_PATH && capture) {
					if (!(await page.evaluate(() => Reflect.has(window, 'axe')))) {
						await page.addScriptTag({ path: process.env.AXE_PATH });
					}
					const violations = await page.evaluate(async () => {
						const { violations } = await Reflect.get(window, 'axe').run('main', {
							runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
						});
						return violations.map(({ id }: { id: string }) => id);
					});
					expect.soft(violations, state).toEqual([]);
				}
				if (!output || !capture) return;
				await page.screenshot({ path: join(output, `${width}-${state}-app.png`) });
				if (state === 'chat') {
					await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
					await page.screenshot({ path: join(output, `${width}-chat-top-app.png`) });
				}
				const reference = await context.newPage();
				const layout = width === 1440 ? 'desktop' : 'mobile';
				const url = pathToFileURL(
					join(process.cwd(), 'docs/design-refs/swiss-flow', `${layout}-pages.html`)
				);
				url.hash = `${state}/0`;
				try {
					await reference.setViewportSize({ width, height });
					await reference.goto(url.href);
					await expect(reference.locator('body')).toHaveAttribute('data-view', state);
					await reference.screenshot({ path: join(output, `${width}-${state}-reference.png`) });
				} finally {
					await reference.close();
				}
			};
			await page.goto(SHORT_JD);
			await record('apply');
			await page.getByLabel('Full name').fill('Rani Putri');
			await page.getByLabel('Email').fill('accepted@example.com');
			await page.locator('input[name="cv"]').setInputFiles(CV);
			await submit(page).click();
			await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible();
			await record('received');
			await page.goto(sessionUrl(interview('invited')));
			await expect(page.getByText(/You cannot edit an answer once sent/)).toBeVisible();
			await record('intro');
			for (const [state, reason, heading] of [
				['timeout', 'time_limit', "Time's up"],
				['done', 'completed', 'Interview complete']
			]) {
				const token = interview('short');
				await page.goto(sessionUrl(token));
				await expect(sendButton(page)).toBeVisible();
				if (state === 'timeout') await record('chat');
				await push(page, token, 'session.ended', { finish_reason: reason });
				await expect(page.getByRole('heading', { name: heading })).toBeVisible();
				await record(state);
			}
		});
	}

	test('the header shadow is painted over the page', async ({ page }) => {
		for (const url of [SHORT_JD, sessionUrl(interview('invited'))]) {
			await page.goto(url);
			const header = page.getByRole('banner');
			await expect(header).toHaveCSS('position', 'relative');
			await expect(header).not.toHaveCSS('box-shadow', 'none');
			// Only a page without the shadow would have one flat colour under the header.
			const { height } = await box(header);
			const clip = { x: 600, y: height, width: 1, height: 6 };
			const shown = await page.screenshot({ clip });
			await header.evaluate((el) => (el.style.boxShadow = 'none'));
			expect(shown.equals(await page.screenshot({ clip }))).toBe(false);
		}
	});

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		const desktop = width === 1440;

		test(`interview intro at ${width}x${height} follows the reference`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			for (const kind of ['invited', 'invitedVoice']) {
				await page.goto(sessionUrl(interview(kind)));
				const h1 = page.getByRole('heading', { level: 1, name: 'Before you start' });
				const sheet = page.locator('.apply-sheet');
				await expect(page.getByText('Seeded Engineer', { exact: true })).toBeVisible();
				await expect(page.getByText('Hi Paste Tester,')).toBeVisible();
				await expectStage(page, 'Interview link', 'Introduction');
				await expect.soft(sheet.locator('.applicant-clip')).toBeVisible({ timeout: 1000 });
				await expect(page.locator('[data-rule]')).toHaveCount(4);
				await expect(h1).toHaveCSS(
					'font-size',
					desktop ? '79.2px' : width === 390 ? '40.95px' : '34px'
				);
				const buttons = sheet.getByRole('button');
				await expect(buttons).toHaveText(
					kind === 'invited' ? ['Start screening'] : ['Start with voice', 'Answer in text instead']
				);
				const note = await box(sheet.getByText(/^We note .* A person reviews this\.$/));
				expect(note.bottom).toBeLessThanOrEqual((await box(buttons.first())).y);
				if (desktop) {
					expect((await box(sheet)).y).toBeGreaterThanOrEqual(
						(await box(progress(page))).bottom + 16
					);
					expect((await box(sheet)).right).toBeCloseTo(1360.8, 0);
				}
				await expectTouchTargets(page);
				await expectSwissPage(page);
			}
		});

		test(`text interview at ${width}x${height} follows the reference`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			const token = interview('short');
			await page.goto(sessionUrl(token));
			const sheet = page.locator('.apply-sheet');
			await expect(sheet.getByRole('heading', { level: 2, name: 'Interview' })).toBeVisible();
			await expect(page.getByRole('heading', { level: 1, name: 'Seeded Engineer' })).toBeAttached();
			await expect(page.getByText('Topic 1 of 2')).toBeVisible();
			await expectStage(page, 'Interview', 'In progress');
			await expect(sheet.locator('.applicant-clip')).toHaveCount(0);
			await expect(timer(page)).toHaveCSS('background-color', 'rgb(18, 18, 23)');
			await expect(timer(page)).toHaveText(/^Time left\s*1[34]:\d\d$/);
			// Not a live region, or a screen reader would read every second.
			expect(
				await timer(page).evaluate((el) => el.closest('[aria-live], [role=status]'))
			).toBeNull();
			await expect(sheet.getByText('AI interviewer', { exact: true })).toBeVisible();
			await expect(sendButton(page)).toHaveText('Send answer');
			await answer(page).fill('A draft');
			await expect(sendButton(page)).toBeEnabled();
			await expectTouchTargets(page);
			await expectSwissPage(page);
			if (desktop) {
				const left = await box(timer(page));
				const right = await box(sheet);
				expect(right.x).toBeGreaterThan(left.right);
				expect(Math.abs(right.width - 655)).toBeLessThanOrEqual(3);
				expect(right.y).toBeGreaterThanOrEqual((await box(progress(page))).bottom + 16);
				const offset = await page.locator('.apply-stack').evaluate((el) => {
					const { backgroundColor, display, width, height } = getComputedStyle(el, '::before');
					return {
						backgroundColor,
						shown: display !== 'none' && parseFloat(width) > 0 && parseFloat(height) > 0
					};
				});
				expect(offset, 'the pink sheet behind the interview').toEqual({
					backgroundColor: 'rgb(253, 224, 248)',
					shown: true
				});
			}
		});

		test(`interview ends at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			for (const [reason, heading] of [
				['completed', 'Interview complete'],
				['question_limit', 'Interview complete'],
				['time_limit', "Time's up"],
				['failed', 'We could not finish your screening']
			]) {
				const token = interview('many');
				await page.goto(sessionUrl(token));
				await expect(answer(page)).toBeEnabled();
				await push(page, token, 'session.ended', { finish_reason: reason });
				const h1 = page.getByRole('heading', { level: 1, name: heading });
				await expect(h1).toBeInViewport({ ratio: 1 });
				await expect(page.getByText('Seeded Engineer', { exact: true })).toBeVisible();
				const next = page.locator('.apply-sheet').getByRole('heading', {
					name: 'What happens next'
				});
				await expect(next).toHaveCount(reason === 'failed' ? 0 : 1);
				await expectStage(
					page,
					'Interview',
					{ failed: 'Interrupted', time_limit: "Time's up" }[reason] ?? 'Finished'
				);
				if (reason !== 'failed') {
					await expect
						.soft(page.locator('.apply-sheet .applicant-clip'))
						.toBeVisible({ timeout: 1000 });
				}
				if (reason === 'time_limit') {
					await expect(page.getByRole('status')).toContainText('answers you gave so far were sent');
				}
				await expect(answer(page)).toHaveCount(0);
				await expectSwissPage(page);
			}
		});

		test(`long titles, questions and answers wrap at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			for (const kind of ['invitedLong', 'invitedVoiceLong', 'long', 'voiceLong']) {
				const token = interview(kind);
				await page.goto(sessionUrl(token));
				await expect(page.locator('.apply-sheet')).toBeVisible();
				await expectNoHorizontalScroll(page);
				if (kind.startsWith('invited')) continue;
				await expect(timer(page)).toBeInViewport({ ratio: 1 });
				if (kind !== 'long') continue;
				await answer(page).fill('x'.repeat(2000));
				await expectNoHorizontalScroll(page);
				await push(page, token, 'session.ended', { finish_reason: 'time_limit' });
				await expect(page.getByRole('heading', { name: "Time's up" })).toBeVisible();
				await expectNoHorizontalScroll(page);
			}
		});

		test(`session error page at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			for (const token of ['mock-expired', 'mock-completed', 'not-a-session']) {
				const response = await page.goto(`/s/${token}`);
				expect([404, 410]).toContain(response?.status());
				await expect(
					page.getByRole('heading', { level: 1, name: "We can't open this session" })
				).toBeVisible();
				await expect(page.getByRole('alert')).toBeVisible();
				await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
				await expect(progress(page)).toHaveCount(0);
				await expectSwissPage(page);
			}
		});

		test(`voice interview at ${width}x${height} uses the sheet`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await page.goto(sessionUrl(interview('voice')));
			const sheet = page.locator('.apply-sheet');
			const record = sheet.getByRole('button', { name: 'Start recording your answer' });
			await expect(record).toBeInViewport({ ratio: 1 });
			await expect(sheet.getByRole('heading', { level: 2, name: 'Interview' })).toBeAttached();
			await expect(timer(page)).toBeInViewport({ ratio: 1 });
			await expect(sheet.getByRole('button', { name: 'Type instead' })).toBeVisible();
			await expectTouchTargets(page);
			await expectSwissPage(page);
		});
	}

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[390, 400],
		[320, 568]
	]) {
		test(`each new question, the answer field and Send stay in view at ${width}x${height}`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height });
			const token = interview('many');
			await page.goto(sessionUrl(token));
			await answer(page).focus();
			for (const text of ['Question 9: what broke next?', 'Question 10: and after that?']) {
				await newQuestion(page, token, text);
				const shown = page.getByText(text);
				for (const part of [shown, answer(page), sendButton(page), timer(page)]) {
					await expect(part).toBeInViewport({ ratio: 1 });
				}
				// In the viewport is not enough: the sticky timer must not cover the question.
				if (width < 1024) {
					expect((await box(shown)).y).toBeGreaterThanOrEqual((await box(timer(page))).bottom);
				}
				await expect(answer(page)).toBeFocused();
			}
		});
	}

	test('reading older messages is not interrupted by a new question', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const token = interview('many');
		await page.goto(sessionUrl(token));
		await expect(sendButton(page)).toBeInViewport();
		await page.mouse.move(200, 500);
		await page.mouse.wheel(0, -900);
		const older = page.getByText('Question 5: what did you do?');
		await expect(older).toBeInViewport();
		await expect(sendButton(page)).not.toBeInViewport();
		const before = (await box(older)).y;
		await newQuestion(page, token, 'Question 9: what broke next?');
		await expect(page.getByText('Question 9: what broke next?')).toBeAttached();
		await page.waitForTimeout(200);
		expect(Math.abs((await box(older)).y - before)).toBeLessThanOrEqual(1);
		await expect(timer(page)).toBeInViewport({ ratio: 1 });
	});

	test('the keyboard opening keeps the question and Send in view', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(sessionUrl(interview('many')));
		await answer(page).focus();
		await expect(sendButton(page)).toBeInViewport({ ratio: 1 });
		await page.setViewportSize({ width: 390, height: 400 });
		for (const part of [answer(page), sendButton(page), timer(page)]) {
			await expect(part).toBeInViewport({ ratio: 1 });
		}
	});

	for (const [width, height] of [
		[390, 400],
		[320, 300]
	]) {
		for (const mode of ['text', 'voice fallback']) {
			test(`short keyboard ${width}×${height}: ${mode} keeps the timer and Send reachable`, async ({
				page
			}) => {
				await page.setViewportSize({ width, height: 844 });
				await page.goto(sessionUrl(interview(mode === 'text' ? 'many' : 'voiceLong')));
				if (mode === 'voice fallback') {
					await page.getByRole('button', { name: 'Type instead' }).click();
				}
				await answer(page).fill('Several lines of draft text. '.repeat(28));
				await page.setViewportSize({ width, height });
				const send = sendButton(page);
				await expect(send).toBeEnabled();
				await page.keyboard.press('Escape');
				await expect(answer(page)).toBeFocused();
				await page.keyboard.press('Tab');
				await expect(send).toBeFocused();
				await expect(timer(page)).toBeInViewport({ ratio: 1 });
				await expect(send).toBeInViewport({ ratio: 1 });
				expect((await box(send)).y).toBeGreaterThanOrEqual((await box(timer(page))).bottom);
				await expectNoHorizontalScroll(page);
			});
		}
	}

	test('low time, errors and a lost connection keep their text', async ({ page, context }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const token = interview('low');
		await page.goto(sessionUrl(token));
		await expect(timer(page)).toHaveCSS('background-color', 'rgb(255, 194, 51)');
		await push(page, token, 'error', { code: 'llm', message: 'x', retryable: true });
		await expect(page.getByText('The interviewer ran into a temporary problem.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
		await push(page, token, 'error', { code: 'llm', message: 'x', retryable: false });
		await expect(page.getByText('The interviewer ran into a problem.')).toBeVisible();
		await context.route('**/events*', (route) => route.abort());
		await page.reload();
		await expect(page.getByText('Reconnecting… your draft is kept.')).toBeInViewport();
		await expectNoHorizontalScroll(page);
	});

	test('the "Try again" box at 320px keeps whole words, clear of the timer', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		const token = interview('many');
		await page.goto(sessionUrl(token));
		await expect(answer(page)).toBeEnabled();
		await push(page, token, 'error', { code: 'llm', message: 'x', retryable: true });
		const text = page.getByText('The interviewer ran into a temporary problem.');
		const retry = page.getByRole('button', { name: 'Try again' });
		const alert = page.getByRole('alert').filter({ has: retry });
		await expect(alert).toHaveCSS('border-radius', '0px');
		expect((await box(retry)).y).toBeGreaterThanOrEqual((await box(text)).bottom);
		expect((await box(text)).width).toBeGreaterThan(150);
		await retry.focus();
		await expect(alert).toBeInViewport({ ratio: 1 });
		expect((await box(alert)).y).toBeGreaterThanOrEqual((await box(timer(page))).bottom);
		await expectNoHorizontalScroll(page);
	});

	test('the text interview works with the keyboard alone', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/s/mock-invited');
		const start = page.getByRole('button', { name: 'Start screening' });
		await expect(start).toBeEnabled();
		await page.keyboard.press('Tab');
		await expect(start).toBeFocused();
		await expect(start).toHaveCSS('outline-width', '2px');
		await page.keyboard.press('Enter');
		await expect(answer(page)).toBeEnabled();
		await answer(page).focus();
		await expect(answer(page)).toHaveCSS('outline-width', '2px');
		await expect(answer(page)).toHaveCSS('outline-color', 'rgb(84, 35, 231)');
		await page.keyboard.type('A typed answer');
		await page.keyboard.press('Tab');
		await expect(sendButton(page)).toBeFocused();
		await expect(sendButton(page)).toHaveCSS('outline-width', '2px');
		await page.keyboard.press('Shift+Tab');
		await page.keyboard.press('Enter');
		await expect(page.getByRole('log').getByText('A typed answer')).toBeVisible();
	});
});

test.describe('Swiss Paper review', () => {
	test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');

	const NEEDS_MANUAL_ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';
	const INVITED_ID = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
	const dialog = (page: Page) => page.getByRole('dialog');
	const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });

	async function open(page: Page, id: string, width: number, height: number) {
		await page.setViewportSize({ width, height });
		await page.goto(`/dashboard/applications/${id}`);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page.locator('.review h1')).toBeVisible();
	}

	async function edges(locator: Locator) {
		return locator.evaluate((el) => {
			const { top, bottom, left, right } = el.getBoundingClientRect();
			return { top, bottom, left, right };
		});
	}

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		const desktop = width === 1440;

		test(`review at ${width}x${height} follows the reference`, async ({ page }, testInfo) => {
			await open(page, REVIEW_APPLICATION_ID, width, height);
			const capture = (name: string) =>
				page.screenshot({
					path: testInfo.outputPath(`${name}.png`),
					animations: 'disabled',
					fullPage: true
				});
			const score = page.getByRole('region', { name: 'Overall score' });
			await expect(score.locator('> div')).toHaveCSS('background-color', 'rgb(18, 18, 23)');
			await expectNoHorizontalScroll(page);
			await capture('transcript');
			if (desktop) {
				const transcript = await edges(page.locator('#panel-transcript'));
				expect((await edges(score)).left).toBeGreaterThan(transcript.right);
				await expect(page.getByRole('tab')).toHaveCount(0);
				for (const name of ['Scores', 'Answer authenticity']) {
					await page.getByRole('link', { name, exact: true }).click();
					const id = name === 'Scores' ? 'scores' : 'authenticity';
					await expect(page.locator(`#${id}`)).toBeFocused();
					await expect(page.locator(`#${id}`)).toBeInViewport();
				}
				await expect(page.getByRole('link', { name: 'Spoken English' })).toHaveCount(0);
			} else {
				const bar = page.locator('.job-actions');
				await expect(bar).toHaveCSS('position', 'fixed');
				for (const name of ['Scores', 'Insights']) {
					await tab(page, name).click();
					await expectNoHorizontalScroll(page);
					await capture(name.toLowerCase());
				}
				const small = await page
					.locator('.review :is(a, button, summary, input:not([type=hidden])):visible')
					.evaluateAll((nodes) =>
						nodes
							.filter((el) => {
								const { width, height } = el.getBoundingClientRect();
								return width < 44 || height < 44;
							})
							.map((el) => el.outerHTML)
					);
				expect(small).toEqual([]);
			}
		});

		test(`needs review, voice and invite states at ${width}x${height}`, async ({
			page
		}, testInfo) => {
			await open(page, NEEDS_MANUAL_ID, width, height);
			const see = page.getByRole('link', { name: /See why/ });
			await see.click();
			const row = page.locator('details[id^="criterion-"]').filter({ hasText: 'Needs review' });
			await expect(row).toHaveAttribute('open', '');
			await expect(row.locator('summary')).toBeFocused();
			for (const [name, id] of [
				['needs-review', NEEDS_MANUAL_ID],
				['voice', VOICE_APPLICATION_ID],
				['voice-deleted', 'f2b8d4a1-6c3e-4d9f-8a27-4e3b9c8d5f62'],
				['in-session', '7d444840-9dc0-41d8-b6f8-0a2c1d7e5f40'],
				['shortlisted', '110ec58a-a0f2-4ac4-8393-c866d813b8d1'],
				['failed', 'c9bf9e57-1685-4c89-bafb-ff5af830be8a'],
				['invited', INVITED_ID]
			]) {
				await page.goto(`/dashboard/applications/${id}`);
				await expect(page.locator('.review h1')).toBeVisible();
				await expectNoHorizontalScroll(page);
				await page.screenshot({
					path: testInfo.outputPath(`${name}.png`),
					animations: 'disabled',
					fullPage: true
				});
			}
		});

		test(`long names, emails, quotes and answers wrap at ${width}x${height}`, async ({ page }) => {
			await open(page, REVIEW_APPLICATION_ID, width, height);
			await page
				.locator(
					'.review :is(h1, header p span, [data-pointed], blockquote, mark, summary, .review-body p)'
				)
				.evaluateAll((nodes) => nodes.forEach((el) => el.prepend('LongWord'.repeat(20))));
			await page
				.locator('#panel-transcript p')
				.evaluateAll((nodes) => nodes.forEach((el) => el.prepend('LongWord'.repeat(20))));
			await expectNoHorizontalScroll(page);
			if (desktop) return;
			for (const name of ['Scores', 'Insights']) {
				await tab(page, name).click();
				await expectNoHorizontalScroll(page);
			}
		});

		test(`Jump to answer and Back to score at ${width}x${height}`, async ({ page }) => {
			await open(page, REVIEW_APPLICATION_ID, width, height);
			if (!desktop) await tab(page, 'Scores').click();
			const link = page.getByRole('link', { name: /Jump to answer/ }).first();
			const id = (await link.getAttribute('href'))!.slice(1);
			await link.press('Enter');
			const target = page.locator(`[id="${id}"]`);
			await expect(target).toBeFocused();
			await expect(target).toHaveAttribute('data-pointed', '');
			const back = page.getByRole('button', { name: 'Back to score' });
			await back.press('Enter');
			await expect(link).toBeFocused();
			await expect(link).toBeInViewport({ ratio: 1 });
			if (!desktop) await expect(tab(page, 'Scores')).toHaveAttribute('aria-selected', 'true');
		});
	}

	test('the bottom bar never covers a focused control or the last content', async ({ page }) => {
		await open(page, REVIEW_APPLICATION_ID, 390, 400);
		const bar = page.locator('.job-actions');
		for (const name of ['Transcript', 'Scores', 'Insights']) {
			await tab(page, name).click();
			await tab(page, name).focus();
			for (let i = 0; i < 40; i++) {
				await page.keyboard.press('Tab');
				const covered = await page.evaluate(() => {
					const el = document.activeElement;
					if (!el || el === document.body || !el.closest('[role=tabpanel]')) return null;
					const bottom = el.getBoundingClientRect().bottom;
					return bottom - document.querySelector('.job-actions')!.getBoundingClientRect().top;
				});
				if (covered === null) break;
				expect(covered, `${name}, control ${i}`).toBeLessThanOrEqual(0);
			}
			await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
			const panel = page.locator('[role=tabpanel]:visible');
			expect((await edges(panel)).bottom).toBeLessThanOrEqual((await edges(bar)).top);
		}
	});

	// The same locators as `integration.int.ts`, which only runs in CI.
	test('a new invite link shows as text the recruiter can copy', async ({ page }) => {
		await open(page, INVITED_ID, 1440, 900);
		await page.getByRole('button', { name: 'Get invite link' }).click();
		const notice = page.getByRole('status').filter({ hasText: 'New invite link' });
		const link = notice.getByText(/^\s*https?:\/\/[^/\s]+\/s\/[^/\s]+\s*$/);
		await expect(link).toBeVisible();
		await expect(notice.getByRole('button', { name: 'Copy' })).toBeVisible();
	});

	test('the decision dialog stays when it reopens right after Cancel', async ({ page }) => {
		await open(page, NEEDS_MANUAL_ID, 390, 844);
		const note = dialog(page).getByLabel(/^Note/);
		await page.getByRole('button', { name: 'Shortlist', exact: true }).press('Enter');
		await expect(note).toBeFocused();
		// Both clicks in one task: the browser sends its `close` event only after the second one.
		await page.evaluate(async () => {
			const button = (name: string) =>
				[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;
			const opener = button('Shortlist');
			button('Cancel').click();
			opener.click();
			await new Promise((done) => setTimeout(done, 200));
		});
		await expect(note).toBeFocused();
	});

	test('the decision dialog closes on Escape and Cancel, and an error keeps the note', async ({
		page
	}, testInfo) => {
		await open(page, NEEDS_MANUAL_ID, 390, 844);
		const reject = page.getByRole('button', { name: 'Reject', exact: true });
		const shortlist = page.getByRole('button', { name: 'Shortlist', exact: true });
		await reject.press('Enter');
		await expect(dialog(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(dialog(page)).toHaveCount(0);
		await expect(reject).toBeFocused();

		await shortlist.press('Enter');
		await dialog(page).getByRole('button', { name: 'Cancel' }).press('Enter');
		await expect(dialog(page)).toHaveCount(0);
		await expect(shortlist).toBeFocused();

		await shortlist.press('Enter');
		const note = dialog(page).getByLabel(/^Note/);
		await expect(note).toBeFocused();
		await note.fill('Clear answers');
		await expect(dialog(page).getByText('13 / 1000')).toBeVisible();
		await page.route('**/*decide*', (route) => route.abort());
		await dialog(page).getByRole('button', { name: 'Confirm shortlist' }).click();
		await expect(dialog(page).getByRole('alert')).toContainText("Couldn't save the decision");
		await expect(note).toHaveValue('Clear answers');
		await page.screenshot({ path: testInfo.outputPath('dialog-error.png') });

		await page.unroute('**/*decide*');
		await dialog(page).getByRole('button', { name: 'Confirm shortlist' }).click();
		await expect(dialog(page)).toHaveCount(0);
		await expect(page.getByText('“Clear answers”')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Change to reject' })).toBeFocused();
		await expect(page.locator('.job-actions')).toHaveCount(0);
	});
});

test.describe('Swiss Paper recruiter', () => {
	test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');
	async function openRun(page: Page, id: string) {
		await page.goto(`/dashboard/runs/${id}`);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
	}
	const detail = (page: Page) => page.getByRole('region', { name: 'Step detail' });

	test('incoming events preserve the map scroll while a running replay is held', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 410 });
		await page.clock.install();
		await openRun(page, '2c4e6a8b-5d7f-4b9a-a1c3-7e9b1d3f5a60');
		const stage = page.locator('[data-stage]');
		await expect(stage).toContainText('Receiving events');
		await expect(stage.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0);
		await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
		await page.getByRole('radio', { name: 'Replay' }).click();
		await stage.getByRole('button', { name: 'All events' }).click();
		const dialog = page.getByRole('dialog', { name: 'All events' });
		const map = dialog.locator('[data-steps]').locator('../..');
		await expect(dialog.locator('[data-edge$=">recruiter_gate"]')).toHaveAttribute(
			'data-state',
			'idle'
		);
		const before = await map.evaluate((el) => {
			el.scrollTop = el.scrollHeight;
			return el.scrollTop;
		});
		expect(before).toBeGreaterThan(0);
		const description = dialog.getByText(/\d+ steps · \d+ events/);
		const count = async () => Number((await description.innerText()).match(/(\d+) events/)?.[1]);
		const shown = await count();
		await page.clock.runFor(1200);
		await expect.poll(count).toBeGreaterThan(shown);
		await expect(stage).toContainText(`Event ${shown} /`);
		expect(await map.evaluate((el) => el.scrollTop)).toBe(before);
	});

	test('running replay focuses Show all for empty history', async ({ page }) => {
		await page.clock.install();
		await openRun(page, '2c4e6a8b-5d7f-4b9a-a1c3-7e9b1d3f5a60');
		const stage = page.locator('[data-stage]');
		await expect(stage.getByRole('button', { name: 'All events' })).toBeVisible();
		await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
		await page.getByRole('radio', { name: 'Replay' }).click();
		await expect(stage).toContainText('Paused');
		await expect(stage.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
		await stage.getByRole('button', { name: 'All events' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('button', { name: /Your decision/ }).press('Enter');
		await expect(dialog.getByRole('button', { name: 'Show all' })).toBeFocused();
	});

	test('failed run, step and detail use the X pill', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await openRun(page, '4a8c2e6f-1b3d-4f5a-9e70-5c7a9b1d3f40');
		// The stage draws only once the page runs in the browser, so a key press lands from here on.
		await expect(page.getByText(/^Event (\d+) \/ \1$/)).toBeVisible();
		await expect(
			page.locator('main header span.rounded-badge svg.lucide-x[width="12"]')
		).toBeVisible();
		const step = page.getByRole('button', { name: /^Step 02 Check plan Failed, Code check/ });
		await step.press('Enter');
		await expect(step).toHaveAttribute('aria-pressed', 'true');
		await expect(detail(page)).toContainText('Check plan · Failed');
	});

	for (const [width, height] of [
		[1440, 900],
		[1024, 768],
		[390, 844],
		[320, 568]
	]) {
		for (const [state, id, words] of [
			['finished', SUCCEEDED_RUN_ID, 'Your review'],
			['failed', '8e2a4c6d-3f5b-4a7c-b190-6d8f0a2c4e50', 'Failed'],
			['running', '2c4e6a8b-5d7f-4b9a-a1c3-7e9b1d3f5a60', 'Running'],
			['needs-review', '1d3f5a7b-9c2e-4a6d-8f10-3b5d7f9a1c30', 'Your review']
		]) {
			test(`the ${state} run fits ${width}x${height}`, async ({ page }, testInfo) => {
				await page.setViewportSize({ width, height });
				await openRun(page, id);
				await expect(page.getByRole('button', { name: 'All events' })).toBeEnabled();
				await expect(page.locator('main')).toContainText(words);
				await expectNoHorizontalScroll(page);
				await page.screenshot({
					path: testInfo.outputPath(`run-${state}-${width}.png`),
					fullPage: true
				});
				if (width < 1024) return;
				// The white sheet never covers a step.
				const sheet = await detail(page).boundingBox();
				for (const step of await page.locator('[data-step]').all()) {
					const box = await step.boundingBox();
					if (!sheet || !box) throw new Error('nothing drawn');
					expect(
						box.x + box.width <= sheet.x || box.y + box.height <= sheet.y,
						(await step.getAttribute('aria-label')) ?? ''
					).toBe(true);
				}
			});
		}

		test(`replay by keyboard at ${width}x${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await openRun(page, SUCCEEDED_RUN_ID);
			const at = (n: number) => expect(page.getByText(`Event ${n} / 50`)).toBeVisible();
			await at(50);
			for (const control of await page.locator('[data-stage] button').all()) {
				const box = await control.boundingBox();
				expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
			}
			const slider = page.getByRole('slider', { name: 'Replay position' });
			await slider.press('Home');
			await at(1);
			await slider.press('ArrowRight');
			await at(2);
			await page.getByRole('button', { name: 'Next event' }).press('Enter');
			await at(3);

			const all = page.getByRole('button', { name: 'All events' });
			const dialog = page.getByRole('dialog', { name: 'All events' });
			await all.press('Enter');
			if (width >= 1024) await dialog.getByRole('button', { name: 'History' }).press('Enter');
			else await dialog.getByRole('button', { name: 'All 50 events' }).press('Enter');
			await expect(dialog.locator('ol[data-events] button')).toHaveCount(50);
			const sheet = await dialog.boundingBox();
			expect((sheet?.x ?? 0) + (sheet?.width ?? 0)).toBeLessThanOrEqual(width);
			await expectNoHorizontalScroll(page);
			await page.keyboard.press('Escape');
			await expect(dialog).toHaveCount(0);
			await expect(all).toBeFocused();
			await all.press('Enter');
			await dialog.getByRole('button', { name: 'Close' }).press('Enter');
			await expect(all).toBeFocused();
			await all.press('Enter');
			if (width >= 1024) await dialog.getByRole('button', { name: 'History' }).press('Enter');
			else await dialog.getByRole('button', { name: 'All 50 events' }).press('Enter');
			await dialog.locator('ol[data-events] button').nth(6).press('Enter');
			await expect(dialog).toHaveCount(0);
			await at(7);
			await expect(all).toBeFocused();
		});
	}

	test('the decision buttons stay reachable after an error on a short phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 400 });
		await page.goto(`/dashboard/applications/${REVIEW_APPLICATION_ID}`);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		const open = page.getByRole('button', { name: 'Shortlist', exact: true });
		const dialog = page.getByRole('dialog');
		await expect(async () => {
			await open.click();
			await expect(dialog).toBeVisible({ timeout: 1000 });
		}).toPass();
		await page.route('**/applications/**', (route) =>
			route.request().method() === 'POST' ? route.abort() : route.continue()
		);
		await dialog.getByRole('button', { name: 'Confirm shortlist' }).click();
		await expect(dialog.getByRole('alert')).toBeVisible();
		for (const name of ['Confirm shortlist', 'Cancel']) {
			const button = dialog.getByRole('button', { name });
			await button.focus();
			await expect(button).toBeInViewport({ ratio: 1 });
		}
		await page.keyboard.press('Enter');
		await expect(dialog).toHaveCount(0);
	});

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		test(`recruiter filters and keyboard at ${width}`, async ({ page }, testInfo) => {
			const capture = async (name: string) => {
				await page.screenshot({ path: testInfo.outputPath(name + '.png'), animations: 'disabled' });
			};
			await page.setViewportSize({ width, height });
			await page.goto('/dashboard/login');
			await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
			await page.getByRole('button', { name: 'Sign in' }).click();
			const nav = page.getByRole('navigation', { name: 'Recruiter' });
			await expect(nav).toBeVisible();
			const phone = width < 640;
			const menu = nav.getByRole('button', { name: 'Menu' });
			if (phone) await menu.press('Enter');
			await expect(nav.getByRole('button', { name: 'Sign out' })).toHaveCSS('font-size', '16px');
			await expect(nav.getByRole('link', { name: 'Jobs', exact: true })).toBeVisible();
			await expect(nav.getByRole('button', { name: 'Sign out' })).toBeVisible();
			if (phone) {
				await menu.press('Tab');
				await capture('menu');
				await page.keyboard.press('Escape');
				await expect(menu).toBeFocused();
				await expect(nav.getByRole('button', { name: 'Sign out' })).toBeHidden();
			}
			await expect(page.getByRole('link', { name: 'Create' })).toBeVisible();
			await expect(page.getByRole('table')).toHaveCount(phone ? 0 : 1);
			if (!phone) {
				await expect(page.locator('th').first()).toHaveCSS('font-size', '14px');
				await expect(page.locator('td').first()).toHaveCSS('font-size', '16px');
				await expect(page.locator('td .jobs-link').first()).toHaveCSS('font-size', '18px');
			}
			const all = page.getByRole('radio', { name: /All\s*2/ });
			await expect(all).toHaveCSS('font-size', '16px');
			await expect(all.locator('.ticket-face')).toHaveCSS('background-color', 'rgb(18, 18, 23)');
			await all.press('End');
			await expect(page.getByRole('radio', { name: /Closed\s*0/ })).toBeChecked();
			await expect(page.getByText('No closed jobs')).toBeVisible();
			await expect(page.getByText('No closed jobs')).toHaveCSS('color', 'rgb(18, 18, 23)');
			await expect(page.getByText('Choose another status to see jobs.')).toHaveCSS(
				'color',
				'rgb(96, 96, 122)'
			);
			await page.keyboard.press('Home');
			const job = page.locator(`main a[href$="/jobs/${JOB_ID}"]:visible`);
			await job.evaluate((el) => el.prepend('LongTitle'.repeat(12)));
			await expectNoHorizontalScroll(page);
			const gate = Promise.withResolvers<void>();
			await page.route('**/' + JOB_ID + '/__data.json*', async (route) => {
				await gate.promise;
				await route.continue();
			});
			try {
				await job.press('Enter');
				await expect(page.getByText('Loading applicants')).toBeAttached();
				await capture('loading');
				expect(
					await page
						.locator('main [class*="animate-pulse"]')
						.evaluateAll((nodes) => [
							...new Set(nodes.map((el) => getComputedStyle(el).backgroundColor))
						])
				).toEqual(['rgb(209, 209, 219)']);
				await expectNoHorizontalScroll(page);
				const placeholders = page.locator('main .skeleton-select:visible');
				await expect(placeholders).toHaveCount(phone ? 1 : 0);
				if (phone) {
					await expect(placeholders).toHaveCSS('height', '44px');
				}
			} finally {
				gate.resolve();
			}
			await expect(page).toHaveURL(new RegExp(JOB_ID + '$'));
			const controls = page.locator('main nav a, summary, select:visible, th button:visible');
			await expect(controls).toHaveCount(phone ? 3 : 4);
			await page.keyboard.press('Tab');
			for (const control of await controls.all()) {
				await control.focus();
				await expect(control).toHaveCSS('outline-width', '2px');
			}
			if (!phone) await expect(page.getByRole('radio').first()).toHaveCSS('font-size', '15px');
			await expect(
				page.getByText('Failed', { exact: true }).filter({ visible: true }).locator('.bg-current')
			).toBeVisible();
			const edit = page.getByRole('link', { name: 'Edit job' });
			const copy = page.getByRole('button', { name: 'Copy apply link' });
			await expect(copy).toBeVisible();
			const actions = await Promise.all([edit.boundingBox(), copy.boundingBox()]);
			expect(actions[0]?.height).toBe(44);
			expect(actions[1]?.height).toBe(44);
			expect(actions[0]?.y).toBe(actions[1]?.y);
			await page.locator('summary').press('Enter');
			await expect(page.locator('details')).toHaveAttribute('open', '');
			await expectNoHorizontalScroll(page);
			await capture('about');
			await page.locator('summary').press('Enter');
			if (phone) {
				const sort = page.getByRole('combobox', { name: 'Sort by' });
				await expect(sort).toHaveValue('score');
				await sort.press('End');
				await expect(sort).toHaveValue('applied');
			}
			await page.getByRole('radio', { name: /All/ }).press('ArrowRight');
			await expect(page).toHaveURL(/status=invited/);
			await capture('invited');
			await page.locator('h1').evaluate((el) => el.prepend('LongTitle'.repeat(12)));
			await page
				.getByText(/@/)
				.filter({ visible: true })
				.first()
				.evaluate((el) => el.prepend('long'.repeat(24)));
			await expectNoHorizontalScroll(page);
			await page.locator('main a[href*="/applications/"]:visible').first().press('Enter');
			await expect(page).toHaveURL(/dashboard\/applications/);
			for (const path of [
				'jobs/new',
				'jobs/' + JOB_ID + '/edit',
				'applications/' + REVIEW_APPLICATION_ID,
				'runs/' + SUCCEEDED_RUN_ID
			]) {
				await page.goto('/dashboard/' + path);
				await expect(page.locator('main')).toBeVisible();
				await capture(path.split('/').at(-1)!);
				await expect(nav).toBeVisible();
				await expectNoHorizontalScroll(page);
			}
		});
	}
});

test.describe('Swiss Paper recruiter tickets', () => {
	test.skip(({ isMobile }) => isMobile, 'sets each audit viewport explicitly');

	async function signIn(page: Page) {
		await page.goto('/dashboard/login');
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
	}

	const spokenJobId = '8d0f5b2e-3c41-4a7e-9b6d-2e7f1a4c9d35';

	for (const [width, height, textScale] of [
		[1440, 900, 1],
		[390, 844, 1],
		[320, 568, 1],
		[360, 780, 1],
		[430, 932, 1],
		[768, 900, 1],
		[568, 320, 1],
		[320, 568, 2]
	]) {
		test(`viewport audit at ${width}x${height} and ${textScale * 100}% text`, async ({
			page
		}, info) => {
			await page.setViewportSize({ width, height });
			await signIn(page);
			for (const [name, path] of [
				['jobs', '/dashboard/jobs'],
				['applicants', '/dashboard/jobs/' + JOB_ID],
				['spoken-job', '/dashboard/jobs/' + spokenJobId],
				['new', '/dashboard/jobs/new'],
				['edit', '/dashboard/jobs/' + JOB_ID + '/edit']
			]) {
				await page.goto(path);
				await expect(page.locator('main h1')).toBeVisible();
				await page.evaluate(() => document.fonts.ready.then(() => {}));
				if (textScale > 1) {
					await page.evaluate((scale) => {
						const sizes = Array.from(document.querySelectorAll<HTMLElement>('body *'), (el) => ({
							el,
							size: parseFloat(getComputedStyle(el).fontSize)
						}));
						for (const { el, size } of sizes) el.style.fontSize = size * scale + 'px';
					}, textScale);
				}
				if (name === 'spoken-job') await expect(page.getByText('No applicants yet')).toBeVisible();
				await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });
				await test.step(name + ' fits the viewport', () => expectNoHorizontalScroll(page));
				if (process.env.AXE_PATH && textScale === 1 && [1440, 390, 320].includes(width)) {
					await page.addScriptTag({ path: process.env.AXE_PATH });
					const violations = await page.evaluate(async () => {
						const { violations } = await Reflect.get(window, 'axe').run({
							runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
						});
						return violations.map(
							({ id, nodes }: { id: string; nodes: { target: string[] }[] }) => ({
								id,
								targets: nodes.map(({ target }) => target)
							})
						);
					});
					expect(violations, name).toEqual([]);
				}
			}
		});
	}

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		test(`tickets and ready queue at ${width}x${height}`, async ({ page }, info) => {
			await page.setViewportSize({ width, height });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await signIn(page);
			const nav = page.getByRole('navigation', { name: 'Recruiter' });
			const menu = nav.getByRole('button', { name: 'Menu' });
			if (width < 640) await menu.press('Enter');
			const jobs = nav.getByRole('link', { name: 'Jobs', exact: true });
			const signOut = nav.getByRole('button', { name: 'Sign out' });
			await expect.soft(jobs.locator('.ticket-face')).toHaveCount(1);
			await expect.soft(signOut.locator('.ticket-face')).toHaveCount(1);
			await expect(nav.getByText(/Demo · Sample data|Applicant view/)).toHaveCount(0);
			if (width < 640) {
				await jobs.focus();
				await page.keyboard.press('Escape');
				await expect(menu).toBeFocused();
			}

			const group = page.getByRole('radiogroup', { name: 'Filter jobs by status' });
			const all = group.getByRole('radio', { name: /All/ });
			const closed = group.getByRole('radio', { name: /Closed/ });
			const open = group.getByRole('radio', { name: /Open/ });
			const y = await group
				.getByRole('radio')
				.evaluateAll((options) => options.map((option) => option.getBoundingClientRect().y));
			expect(new Set(y).size).toBe(1);
			await all.press('End');
			await expect(closed).toBeChecked();
			await expect(page.getByText('No closed jobs')).toBeVisible();
			await closed.press('ArrowLeft');
			await expect(open).toBeChecked();
			await expect(open).toBeFocused();
			await expect.soft(open.locator('.ticket-face')).toHaveCount(1);
			if (await open.locator('.ticket-face').count()) {
				await expect(open.locator('.ticket-face')).toHaveCSS('transform', 'none');
				await expect(open).toHaveCSS('outline-width', '2px');
			}
			const title = page.getByRole('link', { name: 'Senior Frontend Engineer', exact: true });
			await expect.soft(title).toHaveCSS('text-decoration-line', 'underline');
			await expectNoHorizontalScroll(page);
			await page.screenshot({ path: info.outputPath('jobs.png') });

			await title.press('Enter');
			const ready = page.getByRole('link', { name: /\d+ ready to review/i });
			await expect.soft(ready).toHaveCount(1);
			if (!(await ready.count())) return;
			await ready.click();
			await expect(page).toHaveURL(/status=review/);
			const filters = page.getByRole('radiogroup', { name: 'Filter by status' });
			await expect(filters.getByRole('radio', { name: /Ready to review/ })).toBeChecked();
			await expect(
				filters.getByRole('radio', { name: /Invited/ }).locator('.ticket-face')
			).toHaveCSS('background-color', 'rgb(235, 233, 241)');
			await expectNoHorizontalScroll(page);
			await page.screenshot({ path: info.outputPath('applicants.png') });
			if (width === 1440) await page.getByRole('button', { name: 'Applied', exact: true }).click();
			else await page.getByRole('combobox', { name: 'Sort by' }).selectOption('applied');
			await expect(page).toHaveURL(/status=review&sort=applied$/);
			await page.locator('main a[href*="/applications/"]:visible').first().press('Enter');
			await expect(page).toHaveURL(/\/dashboard\/applications\//);
			await page.goBack();
			await expect(page).toHaveURL(/status=review&sort=applied$/);
			await expect(filters.getByRole('radio', { name: /Ready to review/ })).toBeChecked();
			await page.locator('main a[href*="/applications/"]:visible').first().press('Enter');
			await page
				.getByRole('navigation', { name: 'Breadcrumb' })
				.getByRole('link', { name: 'Senior Frontend Engineer' })
				.click();
			await expect(page).toHaveURL(/status=review&sort=applied$/);
			await expect(filters.getByRole('radio', { name: /Ready to review/ })).toBeChecked();
		});
	}

	for (const [width, height] of [
		[390, 844],
		[320, 568],
		[390, 400]
	]) {
		test(`save summary and last field at ${width}x${height}`, async ({ page }, info) => {
			await page.setViewportSize({ width, height });
			await signIn(page);
			await page.getByRole('link', { name: 'Create' }).click();
			const bar = page.locator('.job-actions');
			await expect.soft(bar).toContainText('3 criteria');
			await expect.soft(bar).toContainText('Text interview');
			const spoken = page.getByRole('checkbox', { name: 'Spoken English interview' });
			await spoken.check();
			await expect.soft(bar).toContainText('Spoken English interview');
			await page.getByRole('button', { name: 'Add criterion' }).click();
			await expect.soft(bar).toContainText('4 criteria');
			await page.getByRole('button', { name: 'Remove criterion 4' }).click();
			await expect.soft(bar).toContainText('3 criteria');

			const save = bar.getByRole('button', { name: 'Create job' });
			await save.press('Enter');
			await expect(page.getByLabel('Title', { exact: true })).toBeFocused();
			await page.getByLabel('Title', { exact: true }).fill('Fixture job');
			await page
				.locator('#field-description')
				.fill('A fixture description long enough to pass the job editor validation.');
			for (let i = 0; i < 3; i++) {
				await page.locator(`#field-rubric-${i}-label`).fill('Criterion ' + (i + 1));
				if (i < 2)
					await page
						.locator(`#field-rubric-${i}-description`)
						.fill('A complete criterion description.');
			}
			await page.locator('#field-rubric-2-weight').selectOption('3');
			await save.press('Enter');
			const last = page.locator('#field-rubric-2-description');
			await expect(last).toBeFocused();
			const error = page.locator('#field-rubric-2-description-error');
			await expect(error).toBeVisible();
			const dock = await bar.boundingBox();
			const errorBox = await error.boundingBox();
			const lastBox = await last.boundingBox();
			expect(lastBox!.y).toBeGreaterThanOrEqual(0);
			expect(errorBox!.y + errorBox!.height).toBeLessThanOrEqual(dock!.y);
			await expectNoHorizontalScroll(page);
			await page.screenshot({ path: info.outputPath('last-field-error.png') });

			const cancel = bar.getByRole('link', { name: 'Cancel' });
			await cancel.press('Enter');
			const discard = page.getByRole('dialog', { name: 'Discard this draft?' });
			await expect(discard.getByRole('button', { name: 'Keep editing' })).toBeFocused();
			await page.keyboard.press('Escape');
			await expect(cancel).toBeFocused();
			await expect(last).toHaveAttribute('aria-invalid', 'true');
			await cancel.press('Enter');
			await discard.getByRole('button', { name: 'Discard draft' }).click();
			await expect(page).toHaveURL(/\/dashboard\/jobs$/);
			await expect(page.getByText('Fixture job', { exact: true })).toHaveCount(0);
			await page.getByRole('link', { name: 'Edit Senior Frontend Engineer' }).click();
			await expect(page.getByText(/Locked:/)).toBeVisible();
			await expect.soft(bar).toContainText(/\d criteria/);
			await expect(bar.getByRole('button', { name: 'Save changes' })).toBeVisible();
			await expect(page.getByRole('button', { name: 'Add criterion' })).toHaveCount(0);
			await page.screenshot({ path: info.outputPath('edit.png') });
		});
	}
});

test('Swiss Paper recruiter tickets respond to touch at 320px', async ({ page, hasTouch }) => {
	test.skip(!hasTouch, 'phone project provides touch input');
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto('/dashboard/login');
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).tap();
	await expect(page).toHaveURL(/\/dashboard\/jobs$/);
	const menu = page.getByRole('button', { name: 'Menu' });
	await menu.tap();
	const signOut = page.getByRole('button', { name: 'Sign out' });
	await expect(signOut).toBeInViewport();
	await menu.tap();
	await expect(signOut).toBeHidden();
	const closed = page.getByRole('radio', { name: /Closed/ });
	await closed.tap();
	await expect(closed).toBeChecked();
	await expect(page.getByText('No closed jobs')).toBeInViewport();
});

test.describe('Recorded answers review', () => {
	const SEVEN = '851ed818-b66b-45f1-8a40-e20d8cf04c24';

	async function open(page: Page, id: string) {
		await page.goto(`/dashboard/applications/${id}`);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page.locator('.review h1')).toBeVisible();
	}

	test('offers applicant recordings only where audio exists', async ({ page }) => {
		await open(page, VOICE_APPLICATION_ID);
		const start = page.getByRole('button', { name: 'Play recorded answers', exact: true });
		await expect(start).toBeVisible();
		await expect(page.getByText('Typed · Chose to type')).toBeVisible();
		await expect(page.getByText("The recording wasn't saved.")).toBeVisible();
		await expect(page.getByText('AI interviewer', { exact: true }).first()).toBeVisible();
		await start.click();
		await expect(page.getByText('1 of 1', { exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Next recording' })).toBeDisabled();
		await page.goto('/dashboard/applications/f2b8d4a1-6c3e-4d9f-8a27-4e3b9c8d5f62');
		await expect(page.getByText(/Recording deleted after 30 days/)).toBeVisible();
		await expect(start).toHaveCount(0);
		await page.goto('/dashboard/applications/110ec58a-a0f2-4ac4-8393-c866d813b8d1');
		await expect(page.getByRole('heading', { name: 'Maya Lestari' })).toBeVisible();
		await expect(start).toHaveCount(0);
	});

	test('starts in question order, with the next recording ready if autoplay is blocked', async ({
		page,
		isMobile
	}) => {
		await page.addInitScript(() => {
			const play = HTMLMediaElement.prototype.play;
			let attempts = 0;
			HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
				if (++attempts === 2)
					return Promise.reject(new DOMException('Tap to play', 'NotAllowedError'));
				return play.call(this);
			};
		});
		await open(page, SEVEN);
		const start = page.getByRole('button', { name: 'Play recorded answers', exact: true });
		if (isMobile) await start.tap();
		else await start.click();
		await expect(page.getByText('2 of 7', { exact: true })).toBeVisible();
		await expect(page.getByText(/Press play to continue/)).toBeVisible();
		await page.getByRole('button', { name: 'Play recording 2' }).click();
		await expect(page.getByText(/Press play to continue/)).toHaveCount(0);
		await expect(page.getByText('3 of 7', { exact: true })).toBeVisible();
	});

	test('pauses, steps, skips a load failure, and stops after manual playback and navigation', async ({
		page
	}) => {
		await open(page, SEVEN);
		const media = page.locator('audio');
		await expect(media).toHaveCount(7);
		await media.evaluateAll((elements: HTMLAudioElement[]) => {
			for (const element of elements) element.loop = true;
		});
		await page.route((await media.nth(1).getAttribute('src'))!, (route) =>
			route.fulfill({ status: 500 })
		);
		const controls = page.getByRole('group', { name: 'Recorded answers' });
		const playing = page.locator('[data-playing]');
		const selected = (answer: number) =>
			media.nth(answer - 1).locator('xpath=ancestor::div[@id][1]');
		const expectPlaying = async (answer: number) => {
			await expect(selected(answer)).toHaveAttribute('data-playing', '');
			await expect(playing).toHaveCount(1);
			expect(
				await media.evaluateAll(
					(items: HTMLAudioElement[]) => items.filter((m) => !m.paused).length
				)
			).toBe(1);
		};
		await controls.getByRole('button', { name: 'Play recorded answers' }).press('Enter');
		await expectPlaying(1);
		await controls.getByRole('button', { name: 'Pause', exact: true }).press('Space');
		await expect(playing).toHaveCount(0);
		await controls.getByRole('button', { name: 'Play recording 1' }).click();
		await controls.getByRole('button', { name: 'Next recording' }).click();
		await expect(page.getByText("Couldn't play answer 2.", { exact: true })).toBeVisible();
		await expectPlaying(3);
		await expect(controls.getByText('3 of 7')).toBeVisible();
		await controls.getByRole('button', { name: 'Previous recording' }).click();
		await expectPlaying(1);
		await selected(4)
			.getByRole('button', { name: /^Play answer/ })
			.click();
		await expectPlaying(4);
		await controls.getByRole('button', { name: 'Play recorded answers' }).click();
		await expectPlaying(1);
		const element = await media.first().elementHandle();
		await page.getByRole('link', { name: 'Graph run', exact: true }).click();
		await expect(page).toHaveURL(/\/dashboard\/runs\//);
		await expect
			.poll(() => element!.evaluate((audio) => audio instanceof HTMLAudioElement && audio.paused))
			.toBe(true);
	});

	test('a recording resumed with a media key stays the only one playing', async ({ page }) => {
		await open(page, SEVEN);
		const media = page.locator('audio');
		await expect(media).toHaveCount(7);
		await media.evaluateAll((all: HTMLAudioElement[]) => all.forEach((m) => (m.loop = true)));
		const controls = page.getByRole('group', { name: 'Recorded answers' });
		const active = () =>
			media.evaluateAll((all: HTMLAudioElement[]) =>
				all.flatMap((m, i) => (m.paused ? [] : [i + 1])).join()
			);
		// A media key or headset button plays the element without going through the page's buttons.
		const mediaKey = (answer: number) =>
			media.nth(answer - 1).evaluate((m: HTMLAudioElement) => m.play());

		await controls.getByRole('button', { name: 'Play recorded answers' }).click();
		await expect.poll(active).toBe('1');
		await controls.getByRole('button', { name: 'Pause', exact: true }).click();
		await expect.poll(active).toBe('');
		await mediaKey(1);
		await expect(page.locator('[data-playing]')).toHaveCount(1);
		await controls.getByRole('button', { name: 'Next recording' }).click();
		await expect(controls.getByText('2 of 7')).toBeVisible();
		await expect.poll(active).toBe('2');

		await mediaKey(5);
		await expect.poll(active).toBe('5');
		await page.getByRole('button', { name: /^Pause answer/ }).click();
		await expect.poll(active).toBe('');
		await expect(page.locator('[data-playing]')).toHaveCount(0);
	});

	test('leaving while a recording loads raises no error', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await open(page, SEVEN);
		await page.route(/\/messages\/[^/]+\/audio$/, () => {}); // never answers
		const requested = page.waitForRequest(/\/messages\/[^/]+\/audio$/);
		await page.getByRole('button', { name: 'Play recorded answers' }).click();
		await requested;
		await page.getByRole('link', { name: 'Graph run', exact: true }).click();
		await expect(page).toHaveURL(/\/dashboard\/runs\//);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('a small phone shows why a recording was skipped', async ({ page, isMobile }) => {
		test.skip(isMobile, 'uses an explicit viewport');
		await page.setViewportSize({ width: 320, height: 568 });
		await open(page, SEVEN);
		await page.route((await page.locator('audio').nth(1).getAttribute('src'))!, (route) =>
			route.fulfill({ status: 500 })
		);
		const controls = page.getByRole('group', { name: 'Recorded answers' });
		await controls.getByRole('button', { name: 'Play recorded answers' }).click();
		await controls.getByRole('button', { name: 'Next recording' }).click();
		const reason = page.getByText("Couldn't play answer 2.", { exact: true });
		await expect(reason).toBeVisible();
		const dock = page.getByRole('button', { name: 'Shortlist' }).locator('..');
		await expect
			.poll(async () => {
				const [text, bar] = [await reason.boundingBox(), await dock.boundingBox()];
				return text!.y >= 0 && text!.y + text!.height <= bar!.y;
			})
			.toBe(true);
	});

	test.describe('viewport and keyboard', () => {
		test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');
		for (const [width, height, scale = 1] of [
			[1440, 900],
			[390, 844],
			[320, 568],
			[360, 740],
			[430, 932],
			[768, 1024],
			[844, 390],
			[390, 844, 2]
		]) {
			test(`fits ${width}×${height} with ${scale * 100}% text`, async ({ page }, info) => {
				await page.setViewportSize({ width, height });
				await page.emulateMedia({ reducedMotion: 'reduce' });
				await open(page, SEVEN);
				const header = page.locator('.review > header');
				for (const fact of [
					'Ready to review',
					'Session Completed',
					'7 questions',
					'15 min',
					'Cost $0.0041'
				]) {
					await expect(header.getByText(fact, { exact: true })).toBeVisible();
				}
				await expect(header.getByRole('link', { name: 'Download CV (PDF)' })).toHaveAttribute(
					'href',
					/\/dashboard\/applications\/[^/]+\/cv$/
				);
				await expect(page.getByRole('region', { name: 'Overall score' })).toContainText('3.40');
				await page.evaluate(() => document.fonts.ready.then(() => {}));
				if (scale > 1) {
					await page.evaluate(() => {
						const sizes = Array.from(document.querySelectorAll<HTMLElement>('body *'), (el) => ({
							el,
							size: parseFloat(getComputedStyle(el).fontSize)
						}));
						for (const { el, size } of sizes) el.style.fontSize = size * 2 + 'px';
					});
				}
				await expectNoHorizontalScroll(page);
				const capture = (name: string) =>
					page.screenshot({
						path: info.outputPath(`${name}.png`),
						animations: 'disabled'
					});
				await capture('spoken-transcript');
				if (width === 320 && scale === 1) {
					const play = await page
						.getByRole('button', { name: 'Play recorded answers' })
						.boundingBox();
					const dock = await page.locator('.job-actions').boundingBox();
					expect(play!.y + play!.height).toBeLessThanOrEqual(dock!.y);
				}
				const audit = async () => {
					if (!process.env.AXE_PATH || scale !== 1 || ![1440, 390, 320].includes(width)) return;
					const violations = await page.evaluate(async () => {
						const { violations } = await Reflect.get(window, 'axe').run({
							runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
						});
						return violations.map(
							({ id, nodes }: { id: string; nodes: { target: string[] }[] }) => ({
								id,
								targets: nodes.map(({ target }) => target)
							})
						);
					});
					expect(violations).toEqual([]);
				};
				if (process.env.AXE_PATH) await page.addScriptTag({ path: process.env.AXE_PATH });
				await audit();

				const tab = (name: string) => page.getByRole('tab', { name, exact: true });
				if (width < 1024) {
					await expect(tab('Transcript')).toHaveAttribute('data-tone', 'ink');
					await expect(tab('Scores')).toHaveAttribute('data-tone', 'blush');
					await expect(tab('Insights')).toHaveAttribute('data-tone', 'yellow');
					await tab('Transcript').press('ArrowRight');
					await expect(tab('Scores')).toBeFocused();
					await expect(tab('Scores')).toHaveCSS('outline-style', 'solid');
					await expect(tab('Scores').locator('.ticket-face')).toHaveCSS('transform', 'none');
					await expectNoHorizontalScroll(page);
					await audit();
					await capture('spoken-scores');
				}
				const link = page.getByRole('link', { name: /Jump to answer/ }).first();
				const targetId = (await link.getAttribute('href'))!.slice(1);
				await link.press('Enter');
				await expect(page.locator(`[id="${targetId}"]`)).toBeFocused();
				if (width < 1024) await tab('Scores').click();
				await page.locator('#criterion-frontend_depth summary').click();
				const criterion = page.locator('#criterion-communication summary');
				await criterion.click();
				if (width < 1024) {
					await tab('Insights').click();
					await expect(page.getByRole('region', { name: 'Spoken English' })).toContainText(
						'Advisory only'
					);
					await expect(page.getByRole('region', { name: 'Answer authenticity' })).toContainText(
						'Advisory only'
					);
					await expectNoHorizontalScroll(page);
					await audit();
					await capture('spoken-insights');
					await tab('Transcript').click();
				}
				const back = page.getByRole('button', { name: 'Back to score' });
				await back.press('Enter');
				await expect(link).toBeFocused();
				await expect(link).toBeInViewport();
				if (scale === 1 && [1440, 390, 320].includes(width)) {
					await page.goto('/dashboard/applications/110ec58a-a0f2-4ac4-8393-c866d813b8d1');
					await expect(page.getByRole('heading', { name: 'Maya Lestari' })).toBeVisible();
					await capture('typed-transcript');
				}
			});
		}
	});
});

test.describe('Run header', () => {
	test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');

	for (const [width, height, scale] of [
		[1440, 900, 1],
		[390, 844, 1],
		[320, 568, 1],
		[360, 800, 1],
		[430, 932, 1],
		[768, 1024, 1],
		[568, 320, 1],
		[320, 568, 2]
	]) {
		test(`review run at ${width}×${height}, text ×${scale}`, async ({ page }, info) => {
			await page.setViewportSize({ width, height });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const review = `/dashboard/applications/${REVIEW_APPLICATION_ID}`;
			await page.goto(review);
			await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
			await page.getByRole('button', { name: 'Sign in' }).click();
			let skeletonTop: number | undefined;
			const link = page.getByRole('link', { name: 'Graph run', exact: true });
			if (width === 320 && scale === 1) {
				let release = () => {};
				const resume = new Promise<void>((resolve) => (release = resolve));
				await page.route('**/dashboard/runs/*/__data.json*', async (route) => {
					await resume;
					await route.continue();
				});
				try {
					await link.click();
					const skeleton = page.getByRole('status').filter({ hasText: 'Loading graph run' });
					await expect(skeleton).toBeAttached();
					const plot = page.locator('main [aria-busy="true"] > .bg-obsidian');
					skeletonTop = (await plot.boundingBox())?.y;
					expect(skeletonTop).toBeDefined();
					await page.screenshot({ path: info.outputPath('loading.png') });
				} finally {
					release();
				}
			} else {
				await link.click();
			}
			const header = page.locator('main header').first();
			const stage = page.locator('[data-stage]:visible');
			await expect(stage.getByText(/^Run replay/)).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			if (scale === 2) {
				await page.locator('main').evaluate((main) => {
					const sizes = [...main.querySelectorAll<HTMLElement>('*')].map(
						(el) => [el, parseFloat(getComputedStyle(el).fontSize)] as const
					);
					for (const [el, size] of sizes) el.style.fontSize = size * 2 + 'px';
				});
			}
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.screenshot({ path: info.outputPath('opening.png') });
			if (scale === 1 && [1440, 390, 320].includes(width)) {
				const box = (await stage.boundingBox())!;
				const visible = Math.min(height, box.y + box.height) - Math.max(0, box.y);
				if (skeletonTop !== undefined) expect(Math.abs(box.y - skeletonTop)).toBeLessThan(2);
				console.log(`Run stage at ${width}×${height}: top ${box.y}px, visible ${visible}px`);
				if (width === 1440) {
					const plot = (await stage.locator('.plot').boundingBox())!;
					console.log(
						`Run plot at 1440×900: top ${plot.y}px, visible ${Math.min(height, plot.y + plot.height) - plot.y}px`
					);
				}
				await expect.soft(stage.getByText(/^Run replay/)).toBeInViewport({
					ratio: 1
				});
				await expect.soft(stage.getByRole('region', { name: 'Step detail' })).toBeInViewport();
				if (width === 320) await expect(stage.locator('[data-film]')).toBeInViewport({ ratio: 1 });
				if (process.env.AXE_PATH) await page.addScriptTag({ path: process.env.AXE_PATH });
			}
			await expectNoHorizontalScroll(page);
			await expect.soft(header.getByRole('heading', { name: 'Rani Putri' })).toBeVisible({
				timeout: 1000
			});
			// Beside a name, "Passed" would read as a verdict on the applicant.
			await expect.soft(header.getByText('Run finished', { exact: true })).toBeVisible();
			await expect.soft(header.getByText('Passed', { exact: true })).toHaveCount(0);
			const back = header.getByRole('link', { name: 'Back to review' });
			await expect.soft(back).toHaveAttribute('href', review, { timeout: 1000 });
			const summary = header.getByText('Run details', { exact: true });
			await expect(summary).toBeVisible({ timeout: 1000 });
			const places = async () => {
				const parts = [
					header.getByRole('heading', { level: 1 }),
					summary,
					header.getByRole('radiogroup', { name: 'View mode' })
				];
				const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
				return boxes.map((box) => [Math.round(box!.x), Math.round(box!.y)]);
			};
			const closed = await places();
			await summary.press('Enter');
			await expect(header.getByText('Run ID', { exact: true })).toBeVisible();
			expect(await places(), 'opening Run details moves nothing in the header').toEqual(closed);
			await expect(summary).toBeFocused();
			expect(await summary.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
			for (const label of ['Session', 'Run ID', 'Tokens', 'Cost', 'Started']) {
				await expect(header.getByText(label, { exact: true })).toBeVisible();
			}
			await expect(header.getByText(SUCCEEDED_RUN_ID, { exact: true })).toBeVisible();
			await expectNoHorizontalScroll(page);
			if (process.env.AXE_PATH && scale === 1 && [1440, 390, 320].includes(width)) {
				const violations = await page.evaluate(async () => {
					const result = await Reflect.get(window, 'axe').run('main', {
						runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
					});
					return result.violations.map(({ id }: { id: string }) => id);
				});
				expect(violations).toEqual([]);
				await page.screenshot({ path: info.outputPath('run-details.png') });
			}
			await summary.press('Space');
			await expect(header.getByText('Run ID', { exact: true })).toBeHidden();

			if (width === 320 && scale === 1) {
				const all = stage.getByRole('button', { name: 'All events' });
				const card = (await stage.getByRole('region', { name: 'Step detail' }).boundingBox())!;
				const controls = (await stage.getByRole('button', { name: 'Restart' }).boundingBox())!;
				expect(card.y + card.height).toBeLessThanOrEqual(controls.y);
				await all.press('Enter');
				const dialog = page.getByRole('dialog', { name: 'All events' });
				await expect(dialog).toBeVisible();
				await expect(dialog.locator('[data-steps]').locator('li').first()).toBeInViewport();
				const map = dialog.locator('[data-steps]').locator('../..');
				expect(await map.evaluate((el) => el.scrollTop)).toBe(0);
				await page.keyboard.press('Escape');
				await expect(dialog).toHaveCount(0);
				await expect(all).toBeFocused();
			}
			await back.click();
			await expect(page).toHaveURL(review);
		});
	}
});

test('Run header opens and closes with touch on a direct run link', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'uses a touch viewport');
	const run = `/dashboard/runs/${SUCCEEDED_RUN_ID}`;
	await page.goto(run);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign in' }).tap();
	const header = page.locator('main header').first();
	await expect(header.getByRole('heading', { name: 'Graph run', exact: true })).toBeVisible();
	await expect(header.getByText('Passed', { exact: true })).toBeVisible();
	await expect(header.getByRole('link', { name: 'Jobs', exact: true })).toHaveAttribute(
		'href',
		'/dashboard/jobs'
	);
	const summary = header.getByText('Run details', { exact: true });
	await summary.tap();
	await expect(header.getByText(SUCCEEDED_RUN_ID, { exact: true })).toBeVisible();
	await summary.tap();
	await expect(header.getByText(SUCCEEDED_RUN_ID, { exact: true })).toBeHidden();
	await page.goto('/dashboard/runs/11111111-2222-4333-8444-555555555555');
	await expect(page.getByRole('heading', { name: 'Graph run not found' })).toBeVisible();
});

test.describe('Swiss follow-up', () => {
	test.skip(({ isMobile }) => isMobile, 'uses explicit viewports');

	async function signIn(page: Page, path: string) {
		await page.goto(path);
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Sign in' }).click();
		await expect(page.getByRole('navigation', { name: 'Recruiter' })).toBeVisible();
	}

	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[320, 568]
	]) {
		test(`recording feedback at ${width}`, async ({ page }, info) => {
			await page.setViewportSize({ width, height });
			await signIn(page, '/dashboard/applications/' + VOICE_APPLICATION_ID);
			const media = page.locator('audio').first();
			await media.evaluate((audio: HTMLAudioElement) => {
				audio.loop = true;
			});
			const bubble = media.locator('xpath=ancestor::div[@id][1]');
			const button = bubble.getByRole('button');
			const loading = bubble.getByText('Loading recording…', { exact: true });
			const gate = Promise.withResolvers<void>();
			await page.route((await media.getAttribute('src'))!, async (route) => {
				await gate.promise;
				await route.continue();
			});
			try {
				await expect(media).toHaveAttribute('preload', 'none');
				await bubble.screenshot({ path: info.outputPath('idle.png') });
				await button.press('Enter');
				await expect(loading).toBeVisible({ timeout: 1000 });
				await expect(button).toBeFocused();
				await expect(bubble.getByRole('status')).toHaveText('Loading recording…');
				await bubble.screenshot({ path: info.outputPath('loading.png') });
			} finally {
				gate.resolve();
			}
			await expect(button).toHaveAccessibleName(/^Pause answer/);
			await expect(loading).toBeHidden();
			await bubble.screenshot({ path: info.outputPath('playing.png') });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await media.evaluate((audio) => audio.dispatchEvent(new Event('waiting')));
			await expect(loading).toBeVisible();
			await expect(button.locator('svg')).toHaveCSS('animation-name', 'none');
			await button.press('Enter');
			await expect(loading).toBeHidden();
			await expect(button).toBeFocused();
		});

		test(`decision action at ${width}`, async ({ page }, info) => {
			await page.setViewportSize({ width, height });
			await signIn(page, '/dashboard/applications/110ec58a-a0f2-4ac4-8393-c866d813b8d1');
			const button = page.locator('#decision-change');
			const notice = button.locator('xpath=ancestor::*[@data-notice][1]');
			const note = notice.locator('p').last();
			const dialog = page.getByRole('dialog');
			for (const decision of ['shortlisted', 'rejected']) {
				for (const length of ['short', 'long']) {
					if (length === 'long') {
						await note.evaluate((el) => {
							el.textContent = 'A detailed decision note. '.repeat(25);
						});
					}
					await notice.screenshot({ path: info.outputPath(`${decision}-${length}.png`) });
					const action = (await button.boundingBox())!;
					const copy = (await note.locator('..').boundingBox())!;
					expect.soft(action.height).toBeGreaterThanOrEqual(44);
					await expect(button).toHaveCSS('border-top-color', 'rgb(108, 108, 137)');
					if (width === 1440) {
						expect
							.soft(Math.abs(action.y + action.height / 2 - copy.y - copy.height / 2))
							.toBeLessThan(2);
					} else {
						expect.soft(action.y).toBeGreaterThanOrEqual(copy.y + copy.height);
						expect.soft(action.x).toBe(copy.x);
					}
					await expectNoHorizontalScroll(page);
				}
				await button.press('Enter');
				await expect(dialog).toBeVisible();
				await page.keyboard.press('Escape');
				await expect(button).toBeFocused();
				if (decision === 'shortlisted') {
					await button.press('Enter');
					await dialog.getByLabel(/^Note/).fill('A short note');
					await dialog.getByRole('button', { name: 'Confirm reject' }).click();
					await expect(button).toHaveText('Change to shortlist');
				}
			}
		});
	}

	test('favicon on light and dark tabs at 16 and 32 pixels', async ({ page }, info) => {
		await page.goto('/');
		const href = await page.locator('link[rel=icon]').getAttribute('href');
		expect(href).toMatch(/favicon\.svg\?v=/);
		await page.evaluate(async (src) => {
			const sample = document.createElement('div');
			sample.id = 'tab-icon-samples';
			sample.style.cssText = 'display:flex;position:fixed;z-index:100;inset:0 auto auto 0';
			for (const size of [16, 32]) {
				for (const color of ['#f7f7f8', '#121217']) {
					const tab = document.createElement('div');
					tab.style.cssText =
						'display:grid;place-items:center;width:56px;height:48px;background:' + color;
					const icon = new Image(size, size);
					icon.src = src;
					tab.append(icon);
					sample.append(tab);
					await icon.decode();
				}
			}
			document.body.append(sample);
		}, href!);
		await page.locator('#tab-icon-samples').screenshot({ path: info.outputPath('favicon.png') });
	});

	test('cancels and replaces recordings that never answer', async ({ page }) => {
		await signIn(page, '/dashboard/applications/851ed818-b66b-45f1-8a40-e20d8cf04c24');
		await page.route(/\/messages\/[^/]+\/audio$/, () => {});
		const group = page.getByRole('group', { name: 'Recorded answers' });
		await group.getByRole('button', { name: 'Play recorded answers' }).press('Enter');
		await expect(group.getByText('Loading recording…')).toBeVisible({ timeout: 1000 });
		const cancel = group.getByRole('button', { name: 'Cancel loading recording' });
		await expect(cancel).toBeFocused();
		await cancel.press('Enter');
		await expect(page.getByText('Loading recording…', { exact: true })).toHaveCount(0);
		await expect(group.getByRole('button', { name: 'Play recording 1' })).toBeFocused();
		await expect
			.poll(() =>
				page
					.locator('audio')
					.first()
					.evaluate((audio: HTMLAudioElement) => audio.paused)
			)
			.toBe(true);
		await group.getByRole('button', { name: 'Play recording 1' }).press('Enter');
		const players = page.locator('audio').locator('xpath=ancestor::div[@id][1]');
		const firstLoading = players.nth(0).getByText('Loading recording…');
		const nextButton = players.nth(1).getByRole('button');
		await expect(firstLoading).toBeVisible();
		await nextButton.press('Enter');
		await expect(firstLoading).toBeHidden();
		await expect(group.getByText('Loading recording…')).toHaveCount(0);
		await expect(nextButton).toHaveAccessibleName(/^Cancel loading answer/);
		await nextButton.press('Enter');
		await expect(nextButton).toHaveAccessibleName(/^Play answer/);
		await expect(nextButton).toBeFocused();
	});

	test('guards breadcrumb, header and browser Back with a draft', async ({ page }) => {
		await signIn(page, '/dashboard/jobs');
		await page.locator(`main a[href$="/jobs/${JOB_ID}"]:visible`).click();
		const queue = '/dashboard/jobs/' + JOB_ID;
		await expect(page).toHaveURL(queue);
		const editor = page.getByRole('link', { name: 'Edit job' });
		await editor.click();
		const title = page.locator('#field-title');
		const heading = await title.inputValue();
		const dialog = page.getByRole('dialog', { name: 'Discard this draft?' });
		const jobBack = page
			.getByRole('navigation', { name: 'Breadcrumb' })
			.getByRole('link', { name: heading });
		await title.fill('Unsaved title');
		const nativeWarning = page.waitForEvent('dialog');
		const reload = page.evaluate(() => location.reload());
		const warning = await nativeWarning;
		expect(warning.type()).toBe('beforeunload');
		await warning.dismiss();
		await reload;
		await expect(title).toHaveValue('Unsaved title');
		for (const leave of [
			() => jobBack.click(),
			() =>
				page
					.getByRole('navigation', { name: 'Recruiter' })
					.getByRole('link', { name: 'Jobs', exact: true })
					.click(),
			() => page.goBack()
		]) {
			await leave();
			await expect(dialog).toBeVisible({ timeout: 1000 });
			await dialog.getByRole('button', { name: 'Keep editing' }).click();
			await expect(title).toHaveValue('Unsaved title');
		}
		await page.goBack();
		await dialog.getByText('Discard draft').click();
		await expect(page).toHaveURL(queue);
		await editor.click();
		await expect(title).toHaveValue(heading);
		await jobBack.click();
		await expect(page).toHaveURL(queue);
		await expect(dialog).toHaveCount(0);
		await editor.click();
		await title.fill('Another draft');
		await page
			.getByRole('navigation', { name: 'Recruiter' })
			.getByRole('link', { name: 'Jobs', exact: true })
			.click();
		await dialog.getByRole('button', { name: 'Discard draft' }).click();
		await expect(page).toHaveURL(/\/dashboard\/jobs$/);
	});

	test('keeps the pending applicant filter when sorting', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await signIn(page, `/dashboard/jobs/${JOB_ID}`);
		const gate = Promise.withResolvers<void>();
		await page.route('**/' + JOB_ID + '/__data.json*', async (route) => {
			const query = new URL(route.request().url()).searchParams;
			if (query.get('status') === 'invited' && !query.has('sort')) await gate.promise;
			await route.continue();
		});
		const invited = page.getByRole('radio', { name: /^Invited/ });
		const order = page.getByRole('combobox', { name: 'Sort by' });
		try {
			await invited.click();
			await expect(page.getByText('Loading applicants')).toBeAttached();
			await order.selectOption('applied');
			await expect(page).toHaveURL(/status=invited.*sort=applied/, { timeout: 1500 });
		} finally {
			gate.resolve();
		}
		await expect(invited).toBeChecked();
		const rows = await page.locator('.jobs-sheet li:visible').allTextContents();
		expect(rows.length).toBeGreaterThan(0);
		for (const row of rows) expect(row).toContain('Invited');
	});

	test('applicant sort follows the URL on Back and Forward', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await signIn(page, `/dashboard/jobs/${JOB_ID}?status=invited&sort=applied`);
		const order = page.getByRole('combobox', { name: 'Sort by' });
		await expect(order).toHaveValue('applied');
		await page.getByRole('radio', { name: /^All/ }).click();
		await expect(page).toHaveURL(/\?sort=applied$/);
		await order.selectOption('score');
		await expect(page).toHaveURL(new RegExp(JOB_ID + '$'));
		await page.goBack();
		await expect(order).toHaveValue('applied');
		await page.goForward();
		await expect(order).toHaveValue('score');
	});

	async function doubleText(page: Page) {
		await page.evaluate(() => {
			const sizes = Array.from(document.querySelectorAll<HTMLElement>('body *'), (el) => ({
				el,
				size: parseFloat(getComputedStyle(el).fontSize)
			}));
			for (const { el, size } of sizes) el.style.fontSize = size * 2 + 'px';
		});
	}

	test('large text fits the save action and application stages at 320px', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		await signIn(page, `/dashboard/jobs/${JOB_ID}/edit`);
		const save = page.getByRole('button', { name: 'Save changes' });
		await expect(save).toBeVisible();
		await doubleText(page);
		const bounds = await save.boundingBox();
		expect.soft(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
		expect
			.soft(
				await save.evaluate((el) => {
					const text = document.createRange();
					text.selectNodeContents(el);
					const box = el.getBoundingClientRect();
					return [...text.getClientRects()].every(
						(rect) =>
							rect.left >= box.left &&
							rect.right <= box.right &&
							rect.top >= box.top &&
							rect.bottom <= box.bottom
					);
				})
			)
			.toBe(true);
		await page.goto(`/apply/${JOB_ID}`);
		// At the normal text size the three stages stay side by side.
		const tops = await progress(page)
			.getByRole('listitem')
			.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
		expect.soft(new Set(tops).size).toBe(1);
		await doubleText(page);
		const label = progress(page).getByText('Application', { exact: false }).first();
		expect
			.soft(
				await label.evaluate((el) => {
					const text = [...el.childNodes].find((node) =>
						node.textContent?.includes('Application')
					)!;
					const word = document.createRange();
					const start = text.textContent!.indexOf('Application');
					word.setStart(text, start);
					word.setEnd(text, start + 'Application'.length);
					return word.getClientRects().length;
				})
			)
			.toBe(1);
		await expectNoHorizontalScroll(page);
	});
});
