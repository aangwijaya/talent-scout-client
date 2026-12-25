import { execFileSync } from 'node:child_process';
import { test } from '@playwright/test';
import { MOCK_PORT } from './ports';

// compare.mjs exits with an error when a page scrolls sideways. A person judges the images it
// writes to test-results/swiss-paper.
for (const [state, path] of [
	['home', ''],
	['run/5/0', 'dashboard/runs/7c9e6679-7425-40de-944b-e07fc1f90ae7'],
	['review/5/0', 'dashboard/applications/e1a7c3f0-5b2d-4c8e-9f16-3d2a8b7c4e51'],
	['review/0/0', 'dashboard/applications/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed']
]) {
	test(`compare ${state}`, () => {
		execFileSync(
			process.execPath,
			[
				'docs/design-refs/swiss-paper/compare.mjs',
				state,
				`http://localhost:${MOCK_PORT}/${path}`,
				...(path ? ['tests/e2e/recruiter.mjs'] : [])
			],
			{ stdio: 'inherit' }
		);
	});
}
