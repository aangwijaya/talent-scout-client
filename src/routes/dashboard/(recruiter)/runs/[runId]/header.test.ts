import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatCount } from '$lib/components/graph-layout';
import { formatCost } from '$lib/components/review';
import { MOCK_RUN_ID, mockRunEvents } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import { announcement, latestAnnouncement, receivedSeq, runHeader } from './header';

const snapshot = graphRunSnapshot(MOCK_RUN_ID)!;
const events = mockRunEvents[MOCK_RUN_ID];
describe('runHeader', () => {
	it('uses the snapshot during catch-up and the terminal event for final totals', () => {
		const before = runHeader(snapshot, []);
		expect(runHeader(snapshot, events.slice(0, -1))).toEqual(before);
		const end = runHeader(snapshot, events);
		expect(end.status).toBe('succeeded');
		const completed = events.at(-1);
		if (completed?.event !== 'run.completed')
			throw new Error('the mock run must end with run.completed');
		expect(end.cost).toBe(formatCost(completed.data.cost_usd));
		expect(end.tokens).toBe(
			`${formatCount(completed.data.total_tokens_in)} in · ${formatCount(completed.data.total_tokens_out)} out`
		);
	});

	it('adds the work done after the snapshot, and only that', () => {
		// Code-only steps cost nothing, so they could not show a missing sum.
		const done = events.flatMap((event) =>
			event.event === 'node.completed' && event.data.cost_usd > 0 ? [event] : []
		);
		const [counted, later] = [done[0], done[1]];
		const live = {
			...snapshot,
			status: 'running' as const,
			last_seq: counted.seq,
			cost_usd: 1,
			total_tokens_in: 100,
			total_tokens_out: 10
		};
		expect(runHeader(live, [counted, later])).toEqual({
			status: 'running',
			cost: formatCost(1 + later.data.cost_usd),
			tokens: `${formatCount(100 + later.data.tokens_in)} in · ${formatCount(10 + later.data.tokens_out)} out`
		});
	});

	it('shows a run that fails while it is open as failed', () => {
		const failed = {
			run_id: MOCK_RUN_ID,
			seq: 99,
			ts: '',
			attempt: 1,
			node_id: null,
			event: 'run.failed' as const,
			data: { error: 'boom' }
		};
		expect(runHeader({ ...snapshot, status: 'running' }, [failed]).status).toBe('failed');
	});
});

describe('receivedSeq', () => {
	it('is 0 before the first event, then the seq of the newest one', () => {
		expect(receivedSeq([])).toBe(0);
		expect(receivedSeq(events.slice(0, 3))).toBe(events[2].seq);
	});
});

describe('announcement', () => {
	it('names node starts and the end of the run, and stays quiet on edges and checks', () => {
		const said = events.map(announcement);
		expect(said).toContain('Plan interview started');
		expect(said).toContain('Check plan started');
		expect(said.at(-1)).toBe('Run finished');
		events.forEach((event, i) => {
			if (event.event === 'edge.traversed' || event.event.startsWith('check.'))
				expect(said[i]).toBeNull();
		});
	});

	it('says failures and retries with the attempt', () => {
		const base = { run_id: 'r', seq: 1, ts: '', attempt: 2, node_id: 'judge' as const };
		expect(
			announcement({ ...base, event: 'node.failed', data: { error: 'x', will_retry: true } })
		).toBe('Judge answer failed, trying again');
		expect(
			announcement({
				...base,
				event: 'loop.retry',
				data: { attempt: 2, max_attempts: 3, reason: 'r', feedback: 'f' }
			})
		).toBe('Judge answer runs again, attempt 2 of 3');
		expect(
			announcement({ ...base, node_id: null, event: 'run.failed', data: { error: 'boom' } })
		).toBe('Run failed');
	});

	it('picks the newest announceable event of a batch', () => {
		expect(latestAnnouncement([])).toBeNull();
		expect(latestAnnouncement(events)).toBe('Run finished');
	});
});

describe('createAnnouncer', () => {
	afterEach(() => vi.useRealTimers());

	it('says at most one message per interval, and the newest one wins', async () => {
		vi.useFakeTimers();
		const { createAnnouncer } = await import('./header');
		const said: string[] = [];
		const announcer = createAnnouncer(1500, (text) => said.push(text));
		announcer.push('Planner started');
		announcer.push('Planner passed');
		announcer.push('Plan check started');
		expect(said).toEqual(['Planner started']);
		vi.advanceTimersByTime(1499);
		expect(said).toEqual(['Planner started']);
		vi.advanceTimersByTime(1);
		expect(said).toEqual(['Planner started', 'Plan check started']);
		vi.advanceTimersByTime(5000);
		expect(said).toHaveLength(2);
		announcer.dispose();
	});
});
