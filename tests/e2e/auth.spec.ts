import { expect, test } from "@playwright/test";
import { PASSWORD, attemptLogin, linkFromEmail, login, register, sql, uniqueEmail } from "./helpers";

test.describe.serial("authentication", () => {
  const email = uniqueEmail("auth");
  const NEW_PASSWORD = "Brand-new-pass-77";

  test("wrong credentials show one generic message", async ({ page }) => {
    await register(page, { name: "Auth Tester", email });
    await page.context().clearCookies();
    await attemptLogin(page, email, "wrong-password-0");
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    await attemptLogin(page, "nobody@e2e.test", "wrong-password-0");
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  });

  test("sign out ends the session", async ({ page }) => {
    await login(page, email, PASSWORD);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/signedout=1/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("password reset: same answer for unknown emails, single-use link, old sessions revoked", async ({ page, browser }) => {
    // A second device stays signed in until the reset.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await login(otherPage, email, PASSWORD);
    await expect(otherPage).toHaveURL(/\/dashboard/);

    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("unknown@e2e.test");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/If an account exists/)).toBeVisible();
    expect(await sql`select 1 from email_outbox where to_email = 'unknown@e2e.test'`).toHaveLength(0);

    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/If an account exists/)).toBeVisible();
    const link = await linkFromEmail(email, "passwordReset");

    await page.goto(link);
    await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel("Confirm new password").fill("mismatch-pass-1");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page.getByText("Passwords do not match.")).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel("Confirm new password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page).toHaveURL(/reset=1/);

    await page.goto(link);
    await page.getByLabel("New password", { exact: true }).fill("Another-pass-99");
    await page.getByLabel("Confirm new password").fill("Another-pass-99");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page.getByText(/invalid or has expired/)).toBeVisible();

    await otherPage.goto("/dashboard");
    await expect(otherPage).toHaveURL(/\/login/);
    await other.close();

    await attemptLogin(page, email, PASSWORD);
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    await login(page, email, NEW_PASSWORD);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("login is rate limited", async ({ page }) => {
    const victim = uniqueEmail("ratelimit");
    for (let i = 0; i < 8; i++) {
      await attemptLogin(page, victim, `wrong-password-${i}`);
      await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    }
    await attemptLogin(page, victim, "wrong-password-x");
    await expect(page.getByText(/Too many sign-in attempts/)).toBeVisible();
  });

  test("open redirects are blocked", async ({ page }) => {
    await page.goto("/login?next=//evil.example/steal");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/localhost:3100\/dashboard/);
  });
});
