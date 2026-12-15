import { expect, test } from "@playwright/test";
import { ADMIN, login, logout, register, sql, uniqueEmail } from "./helpers";

test.describe.serial("admin: packages and website content", () => {
  test.beforeEach(async ({ page }) => login(page, ADMIN.email, ADMIN.password));

  test("edit a package price and features; the website updates", async ({ page }) => {
    await page.goto("/admin/packages");
    await page.locator("section", { hasText: "BASIC" }).getByRole("link", { name: "Edit" }).click();
    await page.getByLabel("Price (€)").fill("35");
    await page.getByLabel("Included services (one per line)").fill("Music profile review\nCampaign recommendations\nBasic promotion strategy\nCampaign report\nE2E bonus checklist");
    await page.getByRole("button", { name: "Save package" }).click();
    await expect(page.getByText("Package saved.")).toBeVisible();
    await page.goto("/pricing");
    await expect(page.getByText("€35").first()).toBeVisible();
    await expect(page.getByText("E2E bonus checklist")).toBeVisible();
  });

  test("create a package, deactivate it, and it disappears from the site", async ({ page }) => {
    await page.goto("/admin/packages/new");
    await page.getByRole("button", { name: "Save package" }).click();
    await expect(page.getByText("Please check the fields.")).toBeVisible();
    await page.getByLabel("Name").fill("LABEL");
    await page.getByLabel("Slug (URL)").fill("label");
    await page.getByLabel("Price (€)").fill("299");
    await page.getByLabel("Tagline").fill("For independent labels with several releases.");
    await page.getByLabel("Included services (one per line)").fill("Multi-release planning\nLabel reporting");
    await page.getByLabel("Active").check();
    await page.getByRole("button", { name: "Save package" }).click();
    await expect(page.getByText("Package saved.")).toBeVisible();
    await page.goto("/pricing");
    await expect(page.getByText("€299")).toBeVisible();
    await page.goto("/admin/packages");
    await page.locator("section", { hasText: "LABEL" }).getByRole("button", { name: "Deactivate" }).click();
    await expect(page.locator("section", { hasText: "LABEL" }).getByText("Inactive")).toBeVisible();
    await page.goto("/pricing");
    await expect(page.getByText("€299")).toHaveCount(0);
  });

  test("edit homepage text and FAQs", async ({ page }) => {
    await page.goto("/admin/content?tab=home");
    await page.getByLabel("Hero headline").fill("Your Music Deserves an Audience.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Saved\. The website now shows/)).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Music Deserves an Audience.");
    // Restore the original headline for other tests.
    await page.goto("/admin/content?tab=home");
    await page.getByLabel("Hero headline").fill("Your Music Deserves to Be Discovered.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Saved\./)).toBeVisible();

    await page.goto("/admin/content?tab=faqs");
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Question").last().fill("Do you work with labels?");
    await page.getByLabel("Answer").last().fill("Yes, independent labels are welcome.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Saved\./)).toBeVisible();
    await page.goto("/pricing");
    await expect(page.getByText("Do you work with labels?")).toBeVisible();

    // Empty required field is refused server-side
    await page.goto("/admin/content?tab=pricing");
    await page.getByLabel("Introduction").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/intro: Required/)).toBeVisible();
  });

  test("artists list, search and profile view", async ({ page }) => {
    await logout(page);
    await register(page, { name: "Searchable Sol", email: uniqueEmail("sol") });
    await logout(page);
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/artists?q=searchable");
    await expect(page.getByRole("link", { name: "Searchable Sol" })).toBeVisible();
    await page.getByRole("link", { name: "Searchable Sol" }).click();
    await expect(page.getByRole("heading", { name: "Searchable Sol" })).toBeVisible();
    await expect(page.getByText("No campaigns yet.")).toBeVisible();
    await page.goto("/admin/artists?q=zzz-no-match");
    await expect(page.getByText("No accounts found")).toBeVisible();
  });

  test("messages and email outbox are visible to admins", async ({ page }) => {
    await sql`insert into contact_messages (name, email, subject, message) values ('Kim', 'kim@e2e.test', 'Label enquiry from Kim', 'Do you also work with small labels?')`;
    await page.goto("/admin/messages");
    await expect(page.getByText("Label enquiry from Kim")).toBeVisible();
    await page.getByRole("button", { name: "Mark read" }).first().click();
    await page.goto("/admin/emails");
    await expect(page.getByText(/emails are stored here but NOT delivered/)).toBeVisible();
    await page.getByRole("link", { name: /Confirm your email address/ }).first().click();
    await expect(page.locator('iframe[title="Email preview"]')).toBeVisible();
    const [{ n }] = await sql`select count(*)::int as n from email_outbox where status = 'logged'`;
    expect(n).toBeGreaterThan(0);
  });
});
