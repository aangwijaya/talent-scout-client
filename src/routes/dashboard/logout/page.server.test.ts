import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { actions, load } from './+page.server';

const settle = (run: () => unknown) =>
	Promise.resolve()
		.then(run)
		.catch((thrown: unknown) => thrown);

describe('logout', () => {
	it('the action clears the session cookie and redirects to / with a 303', async () => {
		const cookies = { delete: vi.fn() };
		const thrown = await settle(() =>
			actions.default({ cookies } as unknown as Parameters<typeof actions.default>[0])
		);

		expect(cookies.delete).toHaveBeenCalledWith('ts_session', { path: '/' });
		expect(isRedirect(thrown) && [thrown.status, thrown.location]).toEqual([303, '/']);
	});

	it('a GET redirects to / with a 303', async () => {
		const thrown = await settle(() => load({} as Parameters<typeof load>[0]));
		expect(isRedirect(thrown) && [thrown.status, thrown.location]).toEqual([303, '/']);
	});
});
