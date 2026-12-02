import { DEMO_JOB_ID, DEMO_PASSWORD } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { HOME_PATH } from '$lib/server/guards';
import type { PageServerLoad } from './$types';

// The landing exists only on the public demo. Elsewhere `/` goes to Jobs, and the guard in
// `handle` sends a visitor without a session on to the login page.
export const load: PageServerLoad = ({ locals }) => {
	if (locals.recruiter || !DEMO_PASSWORD) redirect(303, HOME_PATH);
	return { demoJobId: DEMO_JOB_ID?.trim() || null };
};
