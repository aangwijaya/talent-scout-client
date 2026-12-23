// Local setup for docs/design-refs/swiss-paper/compare.mjs. Use the Vite mock server.
import type { Locator, Page } from '@playwright/test';
import assert from 'node:assert/strict';

async function checkCenter(control: Locator) {
	const error = await control.evaluate((el) => {
		const box = el.getBoundingClientRect();
		const parts = Array.from(el.childNodes)
			.filter((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent?.trim()))
			.map((n) => {
				const range = document.createRange();
				range.selectNodeContents(n);
				return n instanceof Element ? n.getBoundingClientRect() : range.getBoundingClientRect();
			});
		return Math.max(
			Math.abs(parts[0].left + parts[parts.length - 1].right - box.left - box.right) / 2,
			...parts.map((r) => Math.abs(r.top + r.bottom - box.top - box.bottom) / 2)
		);
	});
	assert.ok(error <= 1.5, `Center offset ${error}px`);
}

export default async function setup(page: Page, side: string, state: string) {
	const actual = side === 'actual';
	const home = state === 'home';
	if (actual && !home) {
		await page.context().addCookies([
			{
				name: 'ts_session',
				value: `${Date.now() + 600000}.mock`,
				url: new URL(page.url()).origin,
				httpOnly: true,
				sameSite: 'Lax'
			}
		]);
		await page.goto(new URL('/dashboard/jobs', page.url()).href);
	}
	await page.evaluate(() => document.fonts.ready);
	assert.ok(
		await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
		'Page overflow'
	);
	const logo = page
		.locator(actual ? 'header span:has(svg)' : '.logo')
		.filter({ hasText: 'Talent Scout' })
		.first();
	const primary = page
		.getByText(home ? 'Sign in' : actual ? 'New job' : 'Create', { exact: true })
		.first();
	const controls = [logo, primary];
	if (home) controls.push(page.getByText('Try the demo', { exact: true }).first());
	if (actual) {
		assert.equal(
			await logo.locator('svg').evaluate((el) => getComputedStyle(el).color),
			'rgb(84, 35, 231)'
		);
		for (const control of controls.slice(1)) {
			await checkCenter(control);
			assert.equal(
				await control.evaluate((el) => getComputedStyle(el).backgroundColor),
				'rgb(18, 18, 23)'
			);
			assert.ok(await control.evaluate((el) => el.getBoundingClientRect().height >= 44));
		}
		if (!home) {
			await page.evaluate(async () => {
				const { mount } = await import(location.origin + '/@id/svelte');
				const { default: Pilot } = await import(
					location.origin + '/src/lib/components/ButtonPilot.svelte'
				);
				const target = document.createElement('aside');
				document.body.append(target);
				mount(Pilot, { target });
			});
			const states = await page.locator('aside button').all();
			assert.equal(states.length, 3);
			for (const button of states) await checkCenter(button);
			assert.equal(await states[1].getAttribute('aria-busy'), 'true');
			assert.ok((await states[1].isDisabled()) && (await states[2].isDisabled()));
			controls.push(...states);
		}
		for (
			let i = 0;
			i < 6 && !(await primary.evaluate((el) => el === document.activeElement));
			i++
		) {
			await page.keyboard.press('Tab');
		}
		assert.ok(await primary.evaluate((el) => el.matches(':focus-visible')));
		await page.waitForFunction(
			() =>
				document.activeElement &&
				getComputedStyle(document.activeElement).boxShadow.includes('rgb(84, 35, 231)')
		);
	}
	// Compare only the rendered controls. Keep the original layout for all measurements above.
	const crops = [];
	for (const control of controls) {
		await control.scrollIntoViewIfNeeded();
		const box = await control.boundingBox();
		assert.ok(box);
		const { x, y, width, height } = box;
		const pad = control === primary ? 5 : 1;
		const png = await page.screenshot({
			animations: 'disabled',
			clip: { x: x - pad, y: y - pad, width: width + 2 * pad, height: height + 2 * pad }
		});
		crops.push(png.toString('base64'));
	}
	await page.evaluate((images) => {
		const sheet = document.createElement('div');
		sheet.style.cssText = 'display:grid;justify-items:center;gap:16px;padding:16px';
		for (const data of images) {
			const img = new Image();
			img.src = 'data:image/png;base64,' + data;
			sheet.append(img);
		}
		document.body.removeAttribute('class');
		document.body.style.cssText = 'margin:0;background:white';
		document.documentElement.style.cssText = 'background:white';
		document.body.replaceChildren(sheet);
	}, crops);
}
