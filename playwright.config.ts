import { defineConfig, devices } from "@playwright/test";

const endToEndPort = 3100;

/**
 * End-to-end journey in a real browser, in fixture mode, at desktop and narrow
 * (375px) widths. Needs the local Supabase stack (`pnpm bootstrap`).
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${String(endToEndPort)}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
    {
      name: "narrow",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: false },
    },
  ],
  webServer: {
    // A production build: what an evaluator runs, and it does not clash with a
    // `next dev` server you may already have open for this project.
    command: `pnpm exec next build && pnpm exec next start --port ${String(endToEndPort)}`,
    url: `http://localhost:${String(endToEndPort)}/login`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: { EXTRACTION_MODE: "fixture" },
  },
});
