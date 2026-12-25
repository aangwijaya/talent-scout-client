// Local USE_MOCK=true preview only, for the comparison in DESIGN.md.
export default async function recruiter(page, side, state) {
	if (side !== 'actual') return;
	await page.getByLabel('Password', { exact: true }).fill('mock-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await page.waitForURL(
		state === 'jobs'
			? /\/dashboard\/jobs$/
			: /\/dashboard\/(?:jobs\/[^/]+(?:\/edit)?|applications\/[^/]+|runs\/[^/]+)$/
	);
	await page.locator('main h1').waitFor();
}
