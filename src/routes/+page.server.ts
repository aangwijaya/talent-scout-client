import { DEMO_JOB_ID, DEMO_PASSWORD } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { HOME_PATH, LOGIN_PATH } from '$lib/server/guards';
import type { PageServerLoad } from './$types';

// The landing exists only on the public demo. A signed-in recruiter goes to Jobs, and anyone
// else outside the demo straight to the sign-in page.
export const load: PageServerLoad = ({ locals }) => {
	if (locals.recruiter) redirect(303, HOME_PATH);
	if (!DEMO_PASSWORD) redirect(303, LOGIN_PATH);
	return { demoJobId: DEMO_JOB_ID?.trim() || null, demoPassword: DEMO_PASSWORD };
};
