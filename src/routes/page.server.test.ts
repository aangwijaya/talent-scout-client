import { isRedirect } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
	DEMO_PASSWORD: '' as string | undefined,
	DEMO_JOB_ID: undefined as string | undefined
}));
vi.mock('$app/env/private', () => ({
	get DEMO_PASSWORD() {
		return env.DEMO_PASSWORD;
	},
	get DEMO_JOB_ID() {
		return env.DEMO_JOB_ID;
	}
}));

const { load } = await import('./+page.server');

const event = (recruiter: object | null = null) => ({ locals: { recruiter } }) as never;

const settle = (run: () => unknown) =>
	Promise.resolve()
		.then(run)
		.catch((thrown: unknown) => thrown);

beforeEach(() => {
	env.DEMO_PASSWORD = '';
	env.DEMO_JOB_ID = undefined;
});

describe('/', () => {
	it('sends a signed-in recruiter to Jobs with a 303, even on the public demo', async () => {
		env.DEMO_PASSWORD = 'demo';
		const thrown = await settle(() => load(event({ token: 't', expiresAt: 1 })));
		expect(isRedirect(thrown) && [thrown.status, thrown.location]).toEqual([
			303,
			'/dashboard/jobs'
		]);
	});

	it.each([[''], [undefined]])(
		'sends a visitor to sign-in with a 303 when DEMO_PASSWORD is %j (not the public demo)',
		async (password) => {
			env.DEMO_PASSWORD = password;
			const thrown = await settle(() => load(event()));
			expect(isRedirect(thrown) && [thrown.status, thrown.location]).toEqual([
				303,
				'/dashboard/login'
			]);
		}
	);

	it.each([
		['job-1', 'job-1'],
		['  job-1 \n', 'job-1'],
		['', null],
		['   ', null],
		[undefined, null]
	])('renders the landing on the public demo with DEMO_JOB_ID %j → %j', async (raw, expected) => {
		env.DEMO_PASSWORD = 'demo';
		env.DEMO_JOB_ID = raw;
		expect(await settle(() => load(event()))).toEqual({
			demoJobId: expected,
			demoPassword: 'demo'
		});
	});
});
