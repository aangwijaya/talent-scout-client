import { DEMO_PASSWORD } from '$app/env/private';
import { error, fail } from '@sveltejs/kit';
import { api } from '$lib/server/api';
import { ApiError } from '$lib/server/api/types';
import { applyErrorMessage } from './errors';
import { validateApplication } from './validate';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	try {
		return { job: await api.getPublicJob(params.jobId), demo: Boolean(DEMO_PASSWORD) };
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) {
			error(404, 'This job could not be found. Please check the link you were given.');
		}
		throw err;
	}
};

export const actions: Actions = {
	default: async ({ params, request }) => {
		const form = await request.formData();
		const errors = validateApplication(form);
		// Sent back with every error, so the form keeps what was typed without JavaScript too.
		const values = {
			name: String(form.get('name') ?? ''),
			email: String(form.get('email') ?? '')
		};
		if (Object.keys(errors).length > 0) return fail(400, { errors, values });

		try {
			const { message } = await api.apply(params.jobId, form);
			return { message };
		} catch (err) {
			if (err instanceof ApiError) {
				return fail(err.status, { error: applyErrorMessage(err), values });
			}
			throw err;
		}
	}
};
