import { expect, test } from "@playwright/test";
import { ADMIN, createPaidCampaign, login, register, uniqueEmail, verifyEmail } from "./helpers";

test.describe("responsive layout (mobile)", () => {
  test("public site: mobile menu and no horizontal overflow", async ({ page }) => {
    for (const path of ["/", "/services", "/pricing", "/about", "/contact", "/register"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
    }
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Pricing" }).click();
    await expect(page).toHaveURL(/\/pricing/);
  });

  test("admin dashboard is usable on mobile", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await expect(page.getByRole("heading", { name: "Business overview" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Campaigns" }).click();
    await expect(page.getByRole("heading", { name: "Campaigns", exact: true })).toBeVisible();
  });

  test("artist dashboard and campaign pages don't overflow on mobile", async ({ page }) => {
    const email = uniqueEmail("mobile");
    await register(page, { name: "Mobile Artist", email });
    await verifyEmail(page, email);
    await createPaidCampaign(page, "Pocket Song");
    for (const path of ["/dashboard", "/dashboard/campaigns", "/dashboard/orders", "/dashboard/profile"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
    }
    await page.goto("/dashboard/campaigns");
    await page.getByRole("link", { name: "Pocket Song" }).click();
    await expect(page.getByRole("heading", { name: "Pocket Song" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("admin campaign page doesn't overflow on mobile", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    for (const path of ["/admin/campaigns", "/admin/artists", "/admin/orders", "/admin/packages", "/admin/content"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
    }
    await page.goto("/admin/campaigns");
    await page.getByRole("link", { name: "Pocket Song" }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
