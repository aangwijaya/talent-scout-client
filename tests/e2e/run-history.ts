import { expect, type Page } from '@playwright/test';

export async function expectCompletedRunInHistory(page: Page) {
	await page.getByRole('button', { name: 'All events' }).click();
	const events = page.getByRole('dialog', { name: 'All events' });
	await events.getByRole('button', { name: 'History', exact: true }).click();
	await expect(events.getByRole('heading', { name: 'Event history' })).toBeVisible();
	await expect(events.getByText(/^run\.completed · #\d+$/)).toBeVisible({
		timeout: 30_000
	});
}
