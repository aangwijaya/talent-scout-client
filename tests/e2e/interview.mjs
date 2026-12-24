// Local USE_MOCK=true preview only, for the comparison in DESIGN.md:
//   pnpm exec node docs/design-refs/swiss-paper/compare.mjs chat/0 \
//     http://localhost:5173/s/mock-invited tests/e2e/interview.mjs
// States: intro/0, chat/0, done/0, timeout/0. The mock never runs out of time, so `timeout/0`
// points the page at a one-event stream that ends the session with `time_limit`.
const ENDED = {
	run_id: 'compare',
	seq: 1,
	ts: '2026-11-05T14:15:00Z',
	node_id: null,
	attempt: null,
	data: { finish_reason: 'time_limit' }
};

export default async function interview(page, side, state) {
	const name = state.split('/')[0];
	if (side !== 'actual') {
		// The prototype's own start, so its timer has a deadline.
		if (name === 'chat') await page.evaluate('startInterview()');
		return;
	}
	if (name === 'timeout') {
		await page.route('**/compare-events*', (route) =>
			route.fulfill({
				contentType: 'text/event-stream',
				body: `event: session.ended\nid: 1\ndata: ${JSON.stringify(ENDED)}\n\n`
			})
		);
		await page.route(page.url(), async (route) => {
			const response = await route.fetch();
			const html = (await response.text()).replace('sseUrl:null', 'sseUrl:"/compare-events"');
			await route.fulfill({ response, body: html });
		});
		await page.reload();
		await page.getByRole('heading', { name: "Time's up" }).waitFor();
		return;
	}
	const start = page.getByRole('button', { name: 'Start screening' });
	await start.and(page.locator(':enabled')).waitFor();
	if (name === 'intro') return;
	await start.click();
	const answer = page.getByLabel('Your answer').and(page.locator(':enabled'));
	await answer.waitFor();
	if (name === 'chat') return;
	const done = page.getByRole('heading', { name: 'Interview complete' });
	for (;;) {
		await done.or(answer).waitFor();
		if (await done.isVisible()) return;
		await answer.fill('I measured first, then fixed the slowest step.');
		await answer.press('Enter');
	}
}
