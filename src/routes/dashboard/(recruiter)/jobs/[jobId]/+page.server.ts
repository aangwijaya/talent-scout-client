import { error } from '@sveltejs/kit';
import { api } from '$lib/server/api';
import { ApiError } from '$lib/server/api/types';
import { rethrowApiError } from '../../api-error';
import { countByStatus, parseStatus } from './applicants';
import type { PageServerLoad } from './$types';

// The endpoint normally returns the whole list. If that changes, suppress counts on partial data.
export const load: PageServerLoad = async ({ params, url }) => {
	const status = parseStatus(url.searchParams.get('status'));
	try {
		const [job, { items, next_cursor }] = await Promise.all([
			api.getJob(params.jobId),
			api.listApplications(params.jobId)
		]);
		if (next_cursor !== null) {
			const applications = status
				? (await api.listApplications(params.jobId, { status })).items
				: items;
			return { job, applications, status, counts: null, total: job.application_count };
		}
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
