import { defineConfig } from '@playwright/test'

const port = process.env.STREAMKIST_TEST_PORT ?? '4173'
export default defineConfig({
	testDir: './e2e',
	testMatch: '**/*.pw.ts',
	workers: 1,
	forbidOnly: Boolean(process.env.CI),
	timeout: 45000,
	use: {
		baseURL: `http://127.0.0.1:${port}`,
		channel: process.env.PLAYWRIGHT_CHANNEL,
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
		viewport: { width: 1440, height: 1000 },
	},
	webServer: {
		command: 'bun run preview',
		url: `http://127.0.0.1:${port}`,
		env: { PORT: port },
		reuseExistingServer: !process.env.CI,
	},
})
