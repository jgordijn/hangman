import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    environmentMatchGlobs: [
      ['src/client/**', 'jsdom'],
      ['test/client/**', 'jsdom'],
    ],
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Strict 100% gate applies to pure logic only (shared models + server logic).
      // UI/animation code is tested at a sensible level but excluded from the gate.
      include: ['src/shared/**/*.ts', 'src/server/**/*.ts'],
      exclude: [
        'src/server/index.ts',
        'src/**/*.test.ts',
        'src/shared/words/**',
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
