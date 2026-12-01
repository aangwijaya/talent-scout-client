import { error } from '@sveltejs/kit';
import { api } from '$lib/server/api';
import { ApiError } from '$lib/server/api/types';
import { rethrowApiError } from '../../api-error';
import { countByStatus, parseStatus } from './applicants';
import type { PageServerLoad } from './$types';

// The list isn't paginated, so one unfiltered call gives the filter its counts and the rows.
export const load: PageServerLoad = async ({ params, url }) => {
	const status = parseStatus(url.searchParams.get('status'));
	try {
		const [job, { items }] = await Promise.all([
			api.getJob(params.jobId),
			api.listApplications(params.jobId)
		]);
		return {
			job,
			applications: status ? items.filter((a) => a.status === status) : items,
			status,
			counts: countByStatus(items),
			total: items.length
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) error(404, "This job doesn't exist");
		rethrowApiError(err);
	}
};
