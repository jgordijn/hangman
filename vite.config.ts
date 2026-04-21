import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		environment: 'jsdom',
		globals: true,
		include: ['src/**/*.{test,spec}.{js,ts}'],
		setupFiles: ['./src/test-setup.ts'],
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*.ts', 'src/hooks.server.ts', 'src/routes/**/+server.ts'],
			exclude: [
				'src/lib/**/*.{test,spec}.ts',
				'src/lib/**/index.ts',
				// context.ts is a thin Svelte setContext/getContext wrapper that
				// can only be exercised inside a running component; it is
				// covered by Playwright end-to-end tests.
				'src/lib/client/context.ts'
			],
			thresholds: {
				lines: 100,
				functions: 100,
				branches: 100,
				statements: 100
			}
		}
	}
});
