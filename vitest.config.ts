import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.ts"],
      // Bootstrap / wiring files are exercised by integration runs, not unit tests.
      exclude: [
        "src/server/main.ts",
        "src/client/main.ts",
        "src/client/dom.ts",
        "src/shared/protocol.ts",
        "src/**/*.d.ts",
      ],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
