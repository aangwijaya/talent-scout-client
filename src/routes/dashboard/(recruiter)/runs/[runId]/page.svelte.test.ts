import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDialog } from '$lib/components/dialog-stub';
import { MOCK_PLANNER_FAILED_RUN_ID, MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route
			.replace('/(recruiter)', '')
			.replace(/\[(\w+)\]/g, (_: string, key: string) => params[key] ?? '')
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/dashboard/runs/x') } }));

const { default: Page } = await import('./+page.svelte');

let phone = false;
let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0);
	stubDialog();
	vi.stubGlobal('matchMedia', (media: string) => ({
		media,
		matches: phone && media.includes('max-width'),
		addEventListener() {},
		removeEventListener() {}
	}));
	Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
	phone = false;
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

/** A complete mock run, opened while it is still running, so its events arrive gradually. */
function openRunning(runId = MOCK_RUN_ID, atStart = false) {
	const snapshot = graphRunSnapshot(runId);
	if (!snapshot) expect.unreachable('the run fixture');
	instance = mount(Page, {
		target: document.body,
		props: {
			data: {
				run: {
					...snapshot,
					status: 'running',
					...(atStart && { last_seq: 0, cost_usd: 0, total_tokens_in: 0, total_tokens_out: 0 })
				},
				stream: null,
				from: null,
				applicantName: null
			},
			params: { runId }
		} as never
	});
	flushSync();
}

const radio = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) =>
		b.textContent?.includes(label)
	)!;

const button = (name: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;

describe('graph run page in the DOM', () => {
	it('pauses at the newest event while a run is still running', () => {
		openRunning();
		vi.advanceTimersByTime(4000);
		flushSync();
		radio('Replay').click();
		flushSync();
		const stage = document.querySelector('[data-stage]')!;
		expect(stage.textContent).toContain('Paused');
		expect(stage.textContent).not.toMatch(/Finished|Play retry/);
		expect(stage.contains(button('Play'))).toBe(true);
		expect(stage.textContent).not.toContain('Replay');
	});

	it('focuses Show all for an empty step and moves focus to the full history', async () => {
		openRunning();
		vi.advanceTimersByTime(4000);
		flushSync();
		button('All events').click();
		flushSync();
		const dialog = document.querySelector('dialog')!;
		dialog
			.querySelector<HTMLButtonElement>(
				'[data-step-grid] button:last-child[title^="Your decision"]'
			)!
			.click();
		await tick();
		expect(dialog.textContent).toContain('This step has no events yet');
		const showAll = dialog.querySelector<HTMLButtonElement>('h3 + button')!;
		expect(document.activeElement).toBe(showAll);
		showAll.click();
		await tick();
		expect(document.activeElement).toBe(dialog.querySelector('h3'));
		expect(dialog.querySelector('h3')?.textContent?.trim()).toBe('Event history');
		expect(dialog.querySelectorAll('[data-events] button').length).toBeGreaterThan(0);
	});

	it('switches to Replay at the last event when a live run ends, and makes Replay the tab stop', () => {
		openRunning();
		expect(radio('Live').getAttribute('aria-checked')).toBe('true');

		vi.advanceTimersByTime(10 * 60_000);
		flushSync();

		const total = mockRunEvents[MOCK_RUN_ID]?.length ?? 0;
		expect(radio('Live').disabled).toBe(true);
		expect(radio('Replay').getAttribute('aria-checked')).toBe('true');
		expect(radio('Replay').tabIndex).toBe(0);
		expect(radio('Live').tabIndex).toBe(-1);
		const slider = document.querySelector<HTMLInputElement>('[aria-label="Replay position"]');
		expect(slider?.value).toBe(String(total));
	});

	it('shows complete totals during stream catch-up and keeps updating in Replay', () => {
		openRunning(MOCK_RUN_ID, true);
		const snapshot = graphRunSnapshot(MOCK_RUN_ID)!;
		const toggle = document.querySelector<HTMLButtonElement>('[aria-controls="run-details"]')!;
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		toggle.click();
		flushSync();
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		const details = document.getElementById('run-details')!;
		const fact = (label: string) =>
			[...details.querySelectorAll('dt')]
				.find((dt) => dt.textContent === label)
				?.nextElementSibling?.textContent?.trim();
		expect(fact('Run ID')).toBe(snapshot.id);
		expect(fact('Session')).toBe(snapshot.session_id);
		expect(fact('Tokens')).toBe('0 in · 0 out');
		expect(fact('Cost')).toBe('$0.0000');

		vi.advanceTimersByTime(4000);
		flushSync();
		radio('Replay').click();
		flushSync();
		document.querySelector<HTMLButtonElement>('[aria-label="Previous event"]')!.click();
		const before = fact('Tokens');
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();

		const completed = mockRunEvents[MOCK_RUN_ID].at(-1);
		if (completed?.event !== 'run.completed') throw new Error('Expected a completed fixture');
		expect(fact('Tokens')).not.toBe(before);
		expect(fact('Tokens')).toBe(
			`${completed.data.total_tokens_in.toLocaleString('en-US')} in · ${completed.data.total_tokens_out.toLocaleString('en-US')} out`
		);
		expect(fact('Cost')).toBe(`$${completed.data.cost_usd.toFixed(4)}`);
		expect(fact('Started')).toMatch(/\d{4}, \d{2}:\d{2} UTC$/);
	});

	it('picking an event of a live run leaves Live and holds the replay there', () => {
		openRunning();
		vi.advanceTimersByTime(8_000);
		flushSync();
		expect(radio('Live').getAttribute('aria-checked')).toBe('true');
		expect(document.querySelector('[aria-label="Replay position"]')).toBeNull();

		button('All events').click();
		flushSync();
		expect(document.body.textContent).not.toMatch(/Play retry|Watch the retry|Event 10 \/ 15/);
		button('History').click();
		flushSync();
		document.querySelectorAll<HTMLButtonElement>('ol[data-events] button')[1].click();
		flushSync();
		expect(radio('Replay').getAttribute('aria-checked')).toBe('true');
		expect(document.querySelector('dialog')).toBeNull();
		expect(document.body.textContent).toMatch(/Event\s+2 \//);
		vi.advanceTimersByTime(8_000);
		flushSync();
		expect(document.body.textContent).toMatch(/Event\s+2 \//);
	});

	it('shows the time of every event in All events', () => {
		openRunning();
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		button('All events').click();
		flushSync();
		expect(document.body.textContent).not.toMatch(/Play retry|Watch the retry|Event 10 \/ 15/);
		button('History').click();
		flushSync();
		const times = [...document.querySelectorAll('ol[data-events] button')].map(
			(row) => row.lastElementChild?.textContent
		);
		expect(times).toHaveLength(50);
		expect(times[0]).toBe('+0:00');
		for (const time of times) expect(time).toMatch(/^\+\d+:\d\d$/);
	});

	it('phones write the status word under the step', () => {
		phone = true;
		openRunning(MOCK_PLANNER_FAILED_RUN_ID);
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		const now = document.querySelector('[data-film]')!.children[1];
		expect(now.lastElementChild?.textContent).toBe('Failed');
		button('All events').click();
		flushSync();
		const step = document.querySelectorAll('ol[data-steps] button')[1];
		expect(step.textContent).toMatch(/Check plan\s*Failed/);
	});

	it.each([false, true])('replays real events with no sample text (phone: %s)', (small) => {
		phone = small;
		openRunning();
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		expect(document.querySelectorAll('[data-stage]')).toHaveLength(1);
		const text = document.body.textContent ?? '';
		expect(text).toMatch(/Event\s+50 \/ 50/);
		expect(text).toContain('Your review');
		for (const sample of ['Sample', '40 million', 'Illustrative', 'Demo'])
			expect(text).not.toContain(sample);
		button('Restart').click();
		flushSync();
		expect(document.querySelector('[data-stage]')?.textContent).not.toContain('Play retry');
		expect(button('Play')).toBeDefined();
		expect(document.body.textContent).toMatch(/Event\s+1 \/ 50/);
	});

	it.each([false, true])('a failed run marks the step that failed (phone: %s)', (small) => {
		phone = small;
		openRunning(MOCK_PLANNER_FAILED_RUN_ID);
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		const detail = () => document.querySelector('[aria-label="Step detail"]')?.textContent;
		const current = () =>
			[...document.querySelectorAll('[aria-current="step"]')].map((step) =>
				step.getAttribute('data-step')
			);
		const next = document.querySelector<HTMLButtonElement>('[aria-label="Next event"]')!;
		expect(next.disabled).toBe(true);
		expect(document.querySelector('[data-stage]')?.textContent).not.toContain('Finished');
		expect(detail()).toContain('Check plan');
		expect(detail()).toContain('Failed');
		if (!small) expect(current()).toEqual(['plan_check']);

		// One event back is the last skipped step: that event still marks its own step.
		document.querySelector<HTMLButtonElement>('[aria-label="Previous event"]')!.click();
		flushSync();
		expect(detail()).toContain('Skipped');
		expect(detail()).not.toContain('Check plan');
		if (!small) expect(current()).not.toContain('plan_check');
	});

	it('phones show the steps around the current one at every event, also on a line', () => {
		phone = true;
		openRunning();
		vi.advanceTimersByTime(10 * 60_000);
		flushSync();
		button('Restart').click();
		flushSync();
		const film = () =>
			[...document.querySelector('[data-film]')!.children].map(
				(column) =>
					column.querySelector('.font-semibold')?.textContent ?? column.textContent?.trim()
			);
		const seen: ReturnType<typeof film>[] = [];
		for (let at = 1; at <= 50; at += 1) {
			const [before, now, after] = film();
			seen.push([before, now, after]);
			expect(before, `event ${at}`).not.toBe(now);
			expect(after, `event ${at}`).not.toBe(now);
			expect(document.querySelector('[data-card]')?.textContent).toContain(now);
			expect(
				document.querySelector('[aria-label="Replay position"]')?.getAttribute('aria-valuetext')
			).toBe(`Event ${at} of 50, ${now}`);
			document.querySelector<HTMLButtonElement>('[aria-label="Next event"]')!.click();
			flushSync();
		}
		// Event 4 is the line from the plan to its check, event 9 the line to the questions.
		expect(seen[3]).toEqual(['Start', 'Plan interview', 'Check plan']);
		expect(seen[8]).toEqual(['Plan interview', 'Check plan', 'Ask questions']);
		expect(seen[49][2]).toBe('End');
	});
});
