import { redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '$lib/server/session';
import type { Actions, PageServerLoad } from './$types';

// Signing out ends on `/`: the landing on the public demo, the sign-in page elsewhere.
export const load: PageServerLoad = () => {
	redirect(303, '/');
};

export const actions: Actions = {
	default: ({ cookies }) => {
		clearSessionCookie(cookies);
		redirect(303, '/');
	}
};
