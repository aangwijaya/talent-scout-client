import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	expect((await page.request.get('/')).status()).toBe(200);
	await page.goto('/dashboard/login');
	await page.waitForLoadState('networkidle');
});

for (const valid of [false, true]) {
	test(`dev login ${valid ? 'redirects to jobs' : 'shows inline failure'}`, async ({ page }) => {
		await page.getByLabel('Password', { exact: true }).fill(valid ? 'mock-password' : 'wrong');
		const post = page.waitForResponse(
			(r) => r.request().method() === 'POST' && r.url().endsWith('/dashboard/login')
		);
		await page.getByRole('button', { name: 'Sign in' }).click();
		expect((await post).status()).toBeLessThan(500);
		if (valid) await expect(page).toHaveURL('/dashboard/jobs');
		else await expect(page.getByRole('alert')).toHaveText('That password is not correct.');
	});
}

test('demo homepage without a job offers only interview review', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Review an interview' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Try an interview' })).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Start application' })).toHaveCount(0);
});
