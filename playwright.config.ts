import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build on port 3100 with a
 * SEPARATE test database (TEST_DATABASE_URL), which is wiped on every run.
 *
 *   npm run build && npm run test:e2e
 */
const PORT = 3100;
export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgres://trackboost:trackboost@localhost:5432/trackboost_test";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Start with the cookie notice dismissed; public.spec checks the notice itself.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: "tb_cookie_notice", value: "1" }] }] },
    screenshot: "only-on-failure",
    launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec/ },
    // Own visitor address, so the sign-up limit (10 per hour per IP) counts the phone separately.
    { name: "mobile", use: { ...devices["Pixel 7"], extraHTTPHeaders: { "x-real-ip": "203.0.113.7" } }, testMatch: /mobile\.spec/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: TEST_DB,
      APP_URL: `http://localhost:${PORT}`,
      DEMO_MODE: "false",
      PAYMENT_PROVIDER: "test",
      EMAIL_PROVIDER: "outbox",
      STAFF_NOTIFY_EMAIL: "team@e2e.test",
      // Fake Spotify API started in global-setup.ts.
      CURATOR_BACKGROUND: "false",
      SPOTIFY_CLIENT_ID: "e2e-id",
      SPOTIFY_CLIENT_SECRET: "e2e-secret",
      SPOTIFY_ACCOUNTS_URL: "http://localhost:3199",
      SPOTIFY_API_URL: "http://localhost:3199",
      // Fast and small so the "Send all" limits can be tested in seconds.
      PITCH_INTERVAL_SECONDS: "1",
      PITCH_DAILY_LIMIT: "2",
      // Dummy values: only used to verify webhook signatures locally, never sent to Stripe.
      STRIPE_SECRET_KEY: "sk_test_e2e_dummy",
      STRIPE_WEBHOOK_SECRET: "whsec_e2e_dummy_secret",
      RESEND_WEBHOOK_SECRET: "whsec_ZTJlLXJlc2VuZC1zZWNyZXQ=",
    },
  },
});
