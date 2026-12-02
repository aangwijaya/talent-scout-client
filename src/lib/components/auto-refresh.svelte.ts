import type { ApplicationStatus } from '$lib/server/api/types';
import { isLive } from './review';

export const REFRESH_MS = 15_000;

type Options = {
	status: () => ApplicationStatus;
	/** True while the decision panel is open or a form is submitting. */
	paused: () => boolean;
	refresh: () => unknown;
};

/**
 * Calls `refresh` every 15 s while the interview or the scoring runs. Must be called during
 * component init; the interval stops when the status settles, while paused, and on unmount.
 */
export function autoRefresh({ status, paused, refresh }: Options): void {
	$effect(() => {
		if (!isLive(status()) || paused()) return;
		const timer = setInterval(refresh, REFRESH_MS);
		return () => clearInterval(timer);
	});
}
