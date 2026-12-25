import type { SessionStatus } from '$lib/server/api/types';

/** Two decimals, or null when there is no score yet. */
export function formatScore(score: number | null): string | null {
	return score === null ? null : score.toFixed(2);
}

const sessionLabels: Record<SessionStatus, string> = {
	invited: 'Not started',
	active: 'In progress',
	completed: 'Completed',
	expired: 'Expired',
	revoked: 'Revoked'
};

export function sessionLabel(status: SessionStatus | null): string {
	return status ? sessionLabels[status] : '—';
}

export function withoutScheme(url: string): string {
	return url.replace(/^[a-z][a-z\d+.-]*:\/\//i, '');
}

const jobDate = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});

/** "4 Nov 2026", in UTC so the server render and the browser agree. */
export function formatJobDate(iso: string): string {
	return jobDate.format(new Date(iso)).replace('Sept ', 'Sep ');
}
