import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration that exercises the Vite dev server (the
 * environment `bun run dev` launches). This guards against the class of
 * bug where WebSocket-powered features work in production builds but
 * silently fail in `vite dev` because the Bun adapter's WebSocket hook
 * is not wired up.
 */
const PORT = 4574;

export default defineConfig({
	testDir: './e2e',
	testMatch: /dev-.*\.spec\.ts/,
	timeout: 30_000,
	fullyParallel: false,
	retries: 0,
	reporter: 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure'
	},
	webServer: {
		command: `./node_modules/.bin/vite dev --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 60_000
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
});
