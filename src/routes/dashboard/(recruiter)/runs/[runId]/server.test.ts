import { redirect } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOCK_RUN_ID, MOCK_RUNNING_RUN_ID } from '$lib/mock';
import { graphRunSnapshot, MOCK_APPLICATION_IDS } from '$lib/server/api/fixtures';
import { mockApi } from '$lib/server/api/mock';
import { ApiError } from '$lib/server/api/types';

vi.mock('$lib/server/api', () => ({ api: mockApi }));

const { load } = await import('./+page.server');
const review = MOCK_APPLICATION_IDS.review;
const call = (from?: string, runId = MOCK_RUN_ID) =>
	load({
		params: { runId },
		url: new URL(`http://localhost/dashboard/runs/${runId}${from ? `?from=${from}` : ''}`)
	} as Parameters<typeof load>[0]);

afterEach(() => vi.restoreAllMocks());

describe('run page load', () => {
	it('passes only the name from a matching application', async () => {
		const lookup = vi.spyOn(mockApi, 'getApplication');
		await expect(call(review)).resolves.toEqual({
			run: graphRunSnapshot(MOCK_RUN_ID),
			stream: null,
			from: review,
			applicantName: 'Rani Putri'
		});
		expect(lookup).toHaveBeenCalledExactlyOnceWith(review);
	});

	it.each([undefined, 'not-a-uuid'])('skips the lookup for from=%s', async (from) => {
		const lookup = vi.spyOn(mockApi, 'getApplication');
		await expect(call(from)).resolves.toMatchObject({ from: null, applicantName: null });
		expect(lookup).not.toHaveBeenCalled();
	});

	it.each([
		['a different run', MOCK_APPLICATION_IDS.inSession, MOCK_RUN_ID],
		['no run', MOCK_APPLICATION_IDS.invited, MOCK_RUN_ID],
		['a missing application', '11111111-2222-4333-8444-555555555555', MOCK_RUNNING_RUN_ID]
	])('omits the name for %s', async (_, from, runId) => {
		await expect(call(from, runId)).resolves.toMatchObject({ from, applicantName: null });
	});

	it('opens without a name after a lookup failure', async () => {
		vi.spyOn(mockApi, 'getApplication').mockRejectedValue(
			new ApiError(500, 'internal_error', 'Unavailable')
		);
		await expect(call(review)).resolves.toMatchObject({ applicantName: null });
	});

	it('preserves the redirect when the application request receives a 401', async () => {
		const location = '/dashboard/login?reason=session_ended';
		vi.spyOn(mockApi, 'getApplication').mockImplementation(() => redirect(303, location));
		await expect(call(review)).rejects.toMatchObject({ status: 303, location });
	});

	it('shows the run-specific 404 and skips the lookup if the run is missing', async () => {
		const lookup = vi.spyOn(mockApi, 'getApplication');
		await expect(call(review, 'missing')).rejects.toMatchObject({
			status: 404,
			body: { message: 'Graph run not found' }
		});
		expect(lookup).not.toHaveBeenCalled();
	});
});
