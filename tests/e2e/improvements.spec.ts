import { expect, test } from "@playwright/test";
import { ADMIN, PASSWORD, createPaidCampaign, login, register, sql, uniqueEmail, verifyEmail } from "./helpers";

test("health check answers when the database is up", async ({ request }) => {
  const r = await request.get("/api/health");
  expect(r.status()).toBe(200);
  expect(await r.json()).toEqual({ ok: true });
});

test("CSV exports are for admins only", async ({ page, request }) => {
  // Signed out: sent to the login page, never a file.
  for (const path of ["/admin/orders/export", "/admin/curators/export"]) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status()).toBe(307);
    expect(r.headers()["location"]).toContain("/login");
  }
  const email = uniqueEmail("csv");
  await register(page, { name: "CSV Artist", email });
  expect((await page.request.get("/admin/orders/export")).status()).toBe(404);
  expect((await page.request.get("/admin/curators/export")).status()).toBe(404);
  await page.context().clearCookies();
  await login(page, ADMIN.email, ADMIN.password);
  const r = await page.request.get("/admin/orders/export");
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toContain("text/csv");
  expect(await r.text()).toContain("Amount (EUR)");
});

test("password can be shown, rules are checked live, signed-in users skip the login page", async ({ page }) => {
  await page.goto("/register");
  const pw = page.getByLabel("Password", { exact: true });
  await pw.fill("short");
  await expect(page.getByText("10+ characters")).toBeVisible();
  await expect(pw).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).first().click();
  await expect(pw).toHaveAttribute("type", "text");
  const email = uniqueEmail("skip");
  await register(page, { name: "Skip Login", email });
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard/);
});

test("artist: spotify links are cleaned, campaigns can be filtered, other devices signed out", async ({ page, browser }) => {
  const email = uniqueEmail("filter");
  await register(page, { name: "Filter Artist", email });
  await verifyEmail(page, email);
  // The wizard cleans a pasted link with tracking.
  await page.goto("/dashboard/campaigns/new");
  await page.getByRole("button", { name: "Continue" }).click();
  const url = page.getByLabel("Spotify track URL");
  await url.fill("spotify:track:4uLU6hMCjMI75M1A2tKUQC");
  await url.blur();
  await expect(url).toHaveValue("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");

  await createPaidCampaign(page, "Filter Song");
  await page.goto("/dashboard/campaigns?show=completed");
  await expect(page.getByText("No completed campaigns")).toBeVisible();
  await page.goto("/dashboard/campaigns?show=active");
  await expect(page.getByRole("link", { name: /Filter Song/ }).first()).toBeVisible();

  // A second device gets signed out.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await login(p2, email, PASSWORD);
  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "Sign out all other devices" }).click();
  await expect(page.getByText("All other devices have been signed out.")).toBeVisible();
  await p2.goto("/dashboard");
  await expect(p2).toHaveURL(/\/login/);
  await other.close();

  // The team was notified about the paid campaign.
  const notes = await sql`select 1 from email_outbox where template = 'staffNewPayment' and subject like '%Filter Song%'`;
  expect(notes.length).toBeGreaterThan(0);
});
