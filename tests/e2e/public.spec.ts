import { expect, test } from "@playwright/test";
import { sql } from "./helpers";

test.describe("public website", () => {
  test("homepage communicates the offer and has all sections", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Music Deserves to Be Discovered.");
    await expect(page.getByRole("link", { name: /Start your campaign/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore our services" })).toBeVisible();
    for (const h of ["Everything a release needs to be heard", "From submission to results in three steps", "Simple packages, transparent costs", "Promotion you can explain to anyone", "Questions, answered honestly"]) {
      await expect(page.getByRole("heading", { name: h })).toBeVisible();
    }
    // Three package cards with a price and a choose-button (prices are editable by admins).
    await expect(page.getByRole("link", { name: /^Choose / })).toHaveCount(3);
    await expect(page.getByText("service fee").first()).toBeVisible();
    // FAQ expands
    await page.getByText("Do you guarantee streams or playlist placements?").click();
    await expect(page.getByText(/Nobody can honestly guarantee streams/)).toBeVisible();
  });

  test("navigation reaches every public page", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const [link, heading] of [["Services", /Legitimate music marketing/], ["Pricing", /Clear packages/], ["About", /Honest promotion/], ["Contact", /Talk to the TrackBoost team/]] as const) {
      await nav.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    }
    for (const [path, heading] of [["/privacy", "Privacy policy"], ["/terms", "Terms of use"], ["/cookies", "Cookie policy"]]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      await expect(page.getByText("legal professional")).toHaveCount(0);
    }
  });

  test("pricing explains ad spend and makes no guarantees", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByRole("heading", { name: "About advertising spend" })).toBeVisible();
    await expect(page.getByText(/do not promise a specific number of streams/i).first()).toBeVisible();
    await expect(page.getByText("Advertising spend not included").first()).toBeVisible();
  });

  test("contact form validates and stores the message", async ({ page }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await page.getByLabel("Name").fill("Sam Tester");
    await page.getByLabel("Email").fill("sam@e2e.test");
    await page.getByLabel("Subject").fill("Question about Growth");
    await page.getByLabel("Message").fill("Hi! Does the Growth package include TikTok ads? Thanks.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(/Your message has been sent/)).toBeVisible();
    const rows = await sql`select * from contact_messages where email = 'sam@e2e.test'`;
    expect(rows).toHaveLength(1);
  });

  test("cookie notice can be dismissed and stays dismissed", async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    await page.goto("/");
    const notice = page.getByRole("region", { name: "Cookie notice" });
    await expect(notice).toBeVisible();
    await notice.getByRole("button", { name: "Got it" }).click();
    await page.reload();
    await expect(notice).toHaveCount(0);
    await context.close();
  });

  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-powered-by"]).toBeUndefined();
  });
});

test("search engines may index public pages but not private areas", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Disallow: /dashboard");
  expect(robots).toContain("Sitemap:");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/pricing</loc>");
  expect(sitemap).not.toContain("/admin");
  const og = await request.get("/opengraph-image");
  expect(og.headers()["content-type"]).toBe("image/png");
});
