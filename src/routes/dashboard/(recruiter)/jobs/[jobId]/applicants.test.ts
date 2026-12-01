import { describe, expect, it } from 'vitest';
import type { ApplicationSummary } from '$lib/server/api/types';
import { countByStatus, parseStatus, sortApplications } from './applicants';

const app = (
	id: string,
	status: ApplicationSummary['status'],
	overall_score: number | null,
	created_at: string
): ApplicationSummary => ({
	id,
	job_id: 'job-1',
	name: id,
	email: `${id}@example.com`,
	status,
	session_status: null,
	overall_score,
	created_at
});

const list = [
	app('a', 'review', 3.2, '2026-11-01T10:00:00Z'),
	app('b', 'invited', null, '2026-11-05T10:00:00Z'),
	app('c', 'review', 4.5, '2026-11-02T10:00:00Z'),
	app('d', 'shortlisted', 4.1, '2026-11-03T10:00:00Z'),
	app('e', 'failed', null, '2026-11-04T10:00:00Z')
];

describe('countByStatus', () => {
	it('counts each status with at least one applicant, in pipeline order', () => {
		expect(countByStatus(list)).toEqual([
			{ status: 'invited', count: 1 },
			{ status: 'review', count: 2 },
			{ status: 'shortlisted', count: 1 },
			{ status: 'failed', count: 1 }
		]);
	});

	it('is empty for no applicants', () => {
		expect(countByStatus([])).toEqual([]);
	});
});

describe('sortApplications', () => {
	it('sorts by overall score, high to low, with empty scores last', () => {
		expect(sortApplications(list, 'score').map((a) => a.id)).toEqual(['c', 'd', 'a', 'b', 'e']);
	});

	it('sorts by applied date, newest first', () => {
		expect(sortApplications(list, 'applied').map((a) => a.id)).toEqual(['b', 'e', 'd', 'c', 'a']);
	});

	it('does not reorder its input', () => {
		sortApplications(list, 'score');
		expect(list[0].id).toBe('a');
	});
});

describe('parseStatus', () => {
	it('accepts an application status and nothing else', () => {
		expect(parseStatus('review')).toBe('review');
		expect(parseStatus('bogus')).toBeNull();
		expect(parseStatus(null)).toBeNull();
	});
});
