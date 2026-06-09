import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['server/**/*.js', 'shared/**/*.js'],
      // index.js is the process bootstrap (listen + signal wiring) and is
      // exercised by deployment smoke checks rather than unit tests.
      exclude: ['server/index.js'],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
