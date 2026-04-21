import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for end-to-end validation of the full flows:
 * public rooms, private rooms, random join, bilingual play, and rematch.
 *
 * Uses the production build booted on a random port so tests exercise the
 * same server the hosted deployment runs.
 */
const PORT = 4573;

export default defineConfig({
	testDir: './e2e',
	// The dev-mode smoke test has its own config + webServer
	// (playwright.dev.config.ts); exclude it from the production suite.
	testIgnore: /dev-.*\.spec\.ts/,
	timeout: 30_000,
	fullyParallel: false, // the server is stateful; run sequentially
	retries: 0,
	reporter: 'list',
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		trace: 'retain-on-failure'
	},
	webServer: {
		command: `bun ./build/index.js`,
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: {
			HOST: '127.0.0.1',
			PORT: String(PORT),
			PUBLIC_BASE_URL: `http://127.0.0.1:${PORT}`
		},
		timeout: 60_000
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }
	]
});
