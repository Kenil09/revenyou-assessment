import path from "node:path";

import { defineConfig } from "vitest/config";

const sharedResolve = {
  alias: {
    "@": path.resolve(import.meta.dirname, "src"),
    // `server-only` throws outside a React Server bundle; tests run plain Node.
    "server-only": path.resolve(import.meta.dirname, "tests/support/empty-module.ts"),
  },
};

export default defineConfig({
  test: {
    projects: [
      {
        resolve: sharedResolve,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: sharedResolve,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/integration/support/load-test-environment.ts"],
          testTimeout: 30_000,
          hookTimeout: 30_000,
          // Tests share one local database; run files one at a time.
          fileParallelism: false,
        },
      },
    ],
  },
});
