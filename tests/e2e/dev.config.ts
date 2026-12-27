import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:5175';
export default defineConfig({
	testMatch: 'login.dev.ts',
	outputDir: 'test-results/dev-login',
	use: { baseURL },
	webServer: {
		command: 'pnpm dev --host localhost --port 5175 --strictPort --force',
		cwd: process.cwd(),
		env: { USE_MOCK: 'true', DEMO_PASSWORD: 'pilot', DEMO_JOB_ID: '' },
		port: 5175
	}
});
