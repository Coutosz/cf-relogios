import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite (`npm run test:e2e`).
 *
 * The web server is started by `tests/e2e/support/start-server.mjs`, which wipes and re-seeds
 * its OWN embedded database (.data/pglite-e2e), creates the QA admin and the E2E fixtures, then
 * runs `next dev` with the fake payment provider. Production refuses PAYMENT_PROVIDER=fake and
 * requires DATABASE_URL (see src/server/env.ts), so the functional suite runs on `next dev`.
 *
 * Secrets (admin password, cron secret) are generated per run and only live in environment
 * variables — set here once, inherited by the web server and by the test workers.
 */
const PORT = Number(process.env.E2E_PORT ?? 3210);
const BASE_URL = `http://localhost:${PORT}`;

process.env.E2E_BASE_URL = BASE_URL;
process.env.E2E_ADMIN_EMAIL ??= "qa@cfrelogios.test";
process.env.E2E_ADMIN_PASSWORD ??= randomBytes(18).toString("base64url");
process.env.E2E_CRON_SECRET ??= randomBytes(24).toString("base64url");

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  globalSetup: "./tests/e2e/support/global-setup.ts",
  // `next dev` compiles routes on demand: generous timeouts, a few workers.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: Number(process.env.E2E_WORKERS ?? 3),
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    navigationTimeout: 60_000,
    actionTimeout: 20_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /setup\/.*\.setup\.ts/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
      testIgnore: [/setup\//, /mobile\.spec\.ts/, /serial\//],
      dependencies: ["setup"],
    },
    {
      name: "mobile",
      // 375 × 812 (iPhone X class) on Chromium, with touch and the mobile user agent.
      use: { ...devices["Pixel 5"], viewport: { width: 375, height: 812 } },
      testMatch: /mobile\.spec\.ts/,
    },
    {
      // Changes global store state (PIX rules, prices, images): runs alone, after everything else.
      name: "serial",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
      testMatch: /serial\/.*\.spec\.ts/,
      dependencies: ["desktop", "mobile"],
    },
  ],
  webServer: {
    command: "node tests/e2e/support/start-server.mjs",
    url: `${BASE_URL}/robots.txt`,
    timeout: 300_000,
    reuseExistingServer: false,
    // Request log of `next dev` only on demand (E2E_SERVER_LOG=1); errors always show.
    stdout: process.env.E2E_SERVER_LOG ? "pipe" : "ignore",
    stderr: "pipe",
    env: {
      PORT: String(PORT),
      SITE_URL: BASE_URL,
      NODE_ENV: "development",
      DATABASE_URL: "",
      PGLITE_DIR: ".data/pglite-e2e",
      UPLOAD_DIR: ".data/uploads-e2e",
      NEXT_DIST_DIR: ".next-e2e",
      PAYMENT_PROVIDER: "fake",
      DEMO_MODE: "true",
      TRUSTED_PROXY_HOPS: "1",
      CRON_SECRET: process.env.E2E_CRON_SECRET,
      E2E_ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL,
      E2E_ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
