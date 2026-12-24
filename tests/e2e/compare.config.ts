import { defineConfig } from '@playwright/test';
import { MOCK_PORT } from './ports';

// The comparison in DESIGN.md: `pnpm exec playwright test -c tests/e2e/compare.config.ts`.
export default defineConfig({
	testMatch: 'review.compare.ts',
	outputDir: '../../test-results/compare',
	reporter: 'list',
	timeout: 120_000,
	webServer: {
		command: `pnpm build && pnpm preview --port ${MOCK_PORT} --strictPort`,
		cwd: process.cwd(),
		env: { USE_MOCK: 'true' },
		port: MOCK_PORT,
		timeout: 180_000
	}
});
