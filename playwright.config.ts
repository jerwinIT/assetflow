import { randomBytes } from "node:crypto";

import { defineConfig, devices } from "@playwright/test";

import { loadTestDatabaseEnv } from "./tests/setup/test-env";

// Fails fast if .env.test.local is missing or points at the dev database.
const testDb = loadTestDatabaseEnv();

// Port 3100 + reuseExistingServer: false, so E2E never attaches to a dev server on :3000
// (which would be using the dev database).
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // Seeds the TEST database (prisma/seed.ts) before any spec runs; journey.spec.ts signs in as a seeded user.
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  // Every test signs up (password hashing) and talks to the hosted test database; with the default
  // of half the CPU cores, parallel sign-ups exceed their timeouts. 2 matches a GitHub runner.
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Production build, as the Next.js testing guide recommends.
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 240_000,
    // process.env wins over .env in Next.js, so the server uses the TEST database.
    // Better Auth gets this server's own origin and a throwaway secret generated per run
    // (sessions only need to live for one test run; no secret is stored in files).
    env: {
      ...testDb,
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
      // AI assistant (Milestone 4): the canned stub model, no API key. The stub refuses to run in
      // production builds unless ASSISTANT_STUB_ALLOWED is set; only this test server sets it.
      ASSISTANT_ENABLED: "true",
      ASSISTANT_MODEL_PROVIDER: "stub",
      ASSISTANT_STUB_ALLOWED: "true",
      // The daily caps count every request in the shared test database, across runs.
      ASSISTANT_DAILY_USER_CAP: "1000000",
      ASSISTANT_DAILY_GLOBAL_CAP: "1000000",
      // The daily sign-up cap (Task 5.2) counts every e2e sign-up in the shared test database.
      SIGN_UP_DAILY_CAP: "1000000",
    },
  },
});
