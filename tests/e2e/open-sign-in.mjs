// Setup for the home comparison in DESIGN.md.
export default async function openSignIn(page, side) {
	if (side === 'actual') await page.waitForLoadState('networkidle');
	await page
		.locator(side === 'actual' ? 'header a[href="/dashboard/login"]' : 'header .accessTrigger')
		.click();
	await page.locator('dialog[open]').waitFor();
}
