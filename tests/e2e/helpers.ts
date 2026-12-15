import { expect, type Page } from "@playwright/test";
import postgres from "postgres";
import { TEST_DB } from "../../playwright.config";

export const sql = postgres(TEST_DB, { max: 2, onnotice: () => {} });
export const ADMIN = { email: "admin@e2e.test", password: "Admin-Password-123" };
export const PASSWORD = "Artist-pass-2026";

export const uniqueEmail = (tag: string) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@e2e.test`;

/** A valid 1×1 PNG. */
export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

/** Finds the newest email to an address in the outbox and returns the first link in it. */
export async function linkFromEmail(to: string, template: string) {
  const rows = await sql<{ text: string }[]>`select text from email_outbox where to_email = ${to} and template = ${template} order by created_at desc limit 1`;
  expect(rows.length, `email ${template} to ${to}`).toBe(1);
  const m = rows[0].text.match(/https?:\/\/\S+/);
  return new URL(m![0]).pathname + new URL(m![0]).search;
}

/** Submits the login form without assuming it succeeds. */
export async function attemptLogin(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Signs in and waits until the app has redirected away from the login page. */
export async function login(page: Page, email: string, password: string) {
  // The suite signs in far more often than a real visitor; reset only the per-IP counter.
  await sql`delete from rate_limits where key like 'login-ip:%'`;
  await attemptLogin(page, email, password);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

export async function logout(page: Page) {
  await page.context().clearCookies();
}

export async function register(page: Page, opts: { name: string; email: string; password?: string }) {
  await page.goto("/register");
  await page.getByLabel("Artist name").fill(opts.name);
  await page.getByLabel("Email").fill(opts.email);
  await page.getByLabel("Password", { exact: true }).fill(opts.password ?? PASSWORD);
  await page.getByLabel("Confirm password").fill(opts.password ?? PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function verifyEmail(page: Page, email: string) {
  await page.goto(await linkFromEmail(email, "verifyEmail"));
  await page.getByRole("button", { name: "Confirm my email address" }).click();
  await expect(page).toHaveURL(/verified=1/);
}

/** Creates a campaign via the API-free path: fills the wizard and pays in the test checkout. */
export async function createPaidCampaign(page: Page, name: string) {
  await page.goto("/dashboard/campaigns/new?package=growth");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Campaign name").fill(name);
  await page.getByLabel("Spotify track URL").fill("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
  await page.getByLabel("Genre").selectOption("Indie");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Search countries").fill("Nether");
  await page.getByLabel("Netherlands").check();
  await page.getByLabel("Ideal audience").fill("Indie fans aged 18 to 30 who love dreamy guitar pop and festivals.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Campaign goals").fill("Grow listeners in the Netherlands ahead of my debut EP release.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Submit & continue to payment" }).click();
  await expect(page).toHaveURL(/\/checkout\/test\//);
  await page.getByRole("button", { name: /Pay .* \(test\)/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/orders\?paid=/);
}
