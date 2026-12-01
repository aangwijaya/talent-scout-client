import type { ApplicationStatus, ApplicationSummary } from '$lib/server/api/types';

/** Pipeline order, which is also the order of the filter segments. */
export const STATUSES = [
	'applied',
	'invited',
	'in_session',
	'scoring',
	'review',
	'shortlisted',
	'rejected',
	'failed'
] as const satisfies readonly ApplicationStatus[];

export type StatusCount = { status: ApplicationStatus; count: number };
export type SortOrder = 'score' | 'applied';

export function parseStatus(value: string | null): ApplicationStatus | null {
	return STATUSES.find((status) => status === value) ?? null;
}

/** One entry per status with at least one applicant. */
export function countByStatus(applications: ApplicationSummary[]): StatusCount[] {
	return STATUSES.map((status) => ({
		status,
		count: applications.filter((a) => a.status === status).length
	})).filter(({ count }) => count > 0);
}

const newestFirst = (a: ApplicationSummary, b: ApplicationSummary) =>
	b.created_at.localeCompare(a.created_at);

/** `score`: high to low, empty scores last (newest first among ties). `applied`: newest first. */
export function sortApplications(
	applications: ApplicationSummary[],
	order: SortOrder
): ApplicationSummary[] {
	return [...applications].sort((a, b) => {
		if (order === 'score' && a.overall_score !== b.overall_score) {
			if (a.overall_score === null) return 1;
			if (b.overall_score === null) return -1;
			return b.overall_score - a.overall_score;
		}
		return newestFirst(a, b);
	});
}
