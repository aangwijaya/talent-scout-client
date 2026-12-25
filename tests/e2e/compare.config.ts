import { defineConfig } from '@playwright/test';
import { MOCK_PORT } from './ports';

// The comparison in DESIGN.md: `pnpm exec playwright test -c tests/e2e/compare.config.ts`.
export default defineConfig({
	testMatch: 'pages.compare.ts',
	outputDir: '../../test-results/compare',
	reporter: 'list',
	timeout: 120_000,
	webServer: {
		command: `pnpm build && pnpm preview --port ${MOCK_PORT} --strictPort`,
		cwd: process.cwd(),
		// With a demo password `/` shows the landing instead of the sign-in page.
		env: { USE_MOCK: 'true', DEMO_PASSWORD: 'mock-password' },
		port: MOCK_PORT,
		timeout: 180_000
	}
});
