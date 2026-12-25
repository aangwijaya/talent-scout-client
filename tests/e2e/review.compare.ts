import { execFileSync } from 'node:child_process';
import { test } from '@playwright/test';
import { MOCK_PORT } from './ports';

// compare.mjs exits with an error when a page scrolls sideways. A person judges the images it
// writes to test-results/swiss-paper.
for (const [state, applicationId] of [
	['review/5/0', '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d'],
	['review/0/0', '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed']
]) {
	test(`compare ${state}`, () => {
		execFileSync(
			process.execPath,
			[
				'docs/design-refs/swiss-paper/compare.mjs',
				state,
				`http://localhost:${MOCK_PORT}/dashboard/applications/${applicationId}`,
				'tests/e2e/recruiter.mjs'
			],
			{ stdio: 'inherit' }
		);
	});
}
