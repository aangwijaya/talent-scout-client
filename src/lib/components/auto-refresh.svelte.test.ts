import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationStatus } from '$lib/server/api/types';
import { REFRESH_MS, autoRefresh } from './auto-refresh.svelte';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(initial: ApplicationStatus) {
	const state = $state({ status: initial, paused: false });
	const refresh = vi.fn();
	const destroy = $effect.root(() => {
		autoRefresh({ status: () => state.status, paused: () => state.paused, refresh });
	});
	flushSync();
	return { state, refresh, destroy };
}

describe('autoRefresh', () => {
	it('refreshes every 15 s while scoring and stops once the status is review', () => {
		const { state, refresh, destroy } = setup('scoring');
		expect(REFRESH_MS).toBe(15_000);
		vi.advanceTimersByTime(14_999);
		expect(refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(refresh).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(15_000);
		expect(refresh).toHaveBeenCalledTimes(2);

		state.status = 'review';
		flushSync();
		vi.advanceTimersByTime(60_000);
		expect(refresh).toHaveBeenCalledTimes(2);
		destroy();
	});

	it('stops on unmount', () => {
		const { refresh, destroy } = setup('in_session');
		destroy();
		vi.advanceTimersByTime(60_000);
		expect(refresh).not.toHaveBeenCalled();
	});

	it('pauses while paused and never runs for a finished status', () => {
		const { state, refresh, destroy } = setup('scoring');
		state.paused = true;
		flushSync();
		vi.advanceTimersByTime(30_000);
		expect(refresh).not.toHaveBeenCalled();
		state.paused = false;
		flushSync();
		vi.advanceTimersByTime(15_000);
		expect(refresh).toHaveBeenCalledTimes(1);
		destroy();

		const idle = setup('review');
		vi.advanceTimersByTime(60_000);
		expect(idle.refresh).not.toHaveBeenCalled();
		idle.destroy();
	});
});
