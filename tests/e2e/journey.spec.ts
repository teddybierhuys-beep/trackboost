import { expect, test } from "@playwright/test";
import { ADMIN, PASSWORD, PNG, linkFromEmail, login, logout, register, sql, uniqueEmail, verifyEmail } from "./helpers";

/**
 * The main business journey, end to end:
 * artist registers → verifies email → submits a campaign with artwork → pays (test mode)
 * → admin reviews, approves, plans, publishes updates/metrics → artist sees verified results
 * → admin refunds.
 */
test.describe.serial("artist + admin campaign journey", () => {
  const email = uniqueEmail("artist");
  let campaignUrl = "";
  let campaignId = "";

  test("registration validates input and signs the artist in", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter your artist name.")).toBeVisible();
    await expect(page.getByText("Please accept the terms and privacy policy.")).toBeVisible();

    await register(page, { name: "Nova Lane", email });
    await expect(page.getByRole("heading", { name: /Welcome, Nova Lane/ })).toBeVisible();
    await expect(page.getByText("Confirm your email address")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Start your first campaign" })).toBeVisible();
    // Welcome + verification emails were generated.
    const mails = await sql`select template from email_outbox where to_email = ${email}`;
    expect(mails.map((m) => m.template).sort()).toEqual(["verifyEmail", "welcome"]);
  });

  test("duplicate registration is refused", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Artist name").fill("Copy");
    await page.getByLabel("Email").fill(email.toUpperCase());
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/already registered/).first()).toBeVisible();
  });

  test("unverified artists can draft but not submit", async ({ page }) => {
    await login(page, email, PASSWORD);
    await page.goto("/dashboard/campaigns/new");
    await page.getByRole("button", { name: "Continue" }).click();
    // Step validation
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Give your campaign a name")).toBeVisible();
    await expect(page.getByText("Use a Spotify track link")).toBeVisible();
    await page.getByLabel("Campaign name").fill("Draft Song");
    await page.getByLabel("Spotify track URL").fill("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
    await page.getByLabel("Genre").selectOption("Pop");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Netherlands").check();
    await page.getByLabel("Ideal audience").fill("Pop listeners in the Netherlands aged 16 to 25.");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Campaign goals").fill("Test the waters before a bigger release later this year.");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("button", { name: "Submit & continue to payment" })).toBeDisabled();
    await page.getByRole("button", { name: "Save as draft" }).click();
    await expect(page).toHaveURL(/saved=1/);
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();
    // Delete the draft: first click arms the button, second click deletes.
    await page.getByRole("button", { name: "Delete draft" }).click();
    await page.getByRole("button", { name: "Click again to delete" }).click();
    await expect(page).toHaveURL(/deleted=1/);
  });

  test("email verification link confirms the address", async ({ page }) => {
    await login(page, email, PASSWORD);
    await verifyEmail(page, email);
    await expect(page.getByText("Your email address is confirmed.")).toBeVisible();
    // Link is single-use
    await page.goto(await linkFromEmail(email, "verifyEmail"));
    await page.getByRole("button", { name: "Confirm my email address" }).click();
    await expect(page.getByText(/invalid, already used or expired/)).toBeVisible();
  });

  test("artist edits profile with validation", async ({ page }) => {
    await login(page, email, PASSWORD);
    await page.goto("/dashboard/profile");
    await page.getByLabel("Instagram URL").fill("not a url");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Use a link like https://instagram.com/yourname")).toBeVisible();
    await page.getByLabel("Instagram URL").fill("https://instagram.com/novalane");
    await page.getByLabel("Country").selectOption("NL");
    await page.getByLabel("Music genre").selectOption("Indie");
    await page.getByLabel("Profile description").fill("Dreamy indie-pop from Utrecht.");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Profile saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Instagram URL")).toHaveValue("https://instagram.com/novalane");
  });

  test("artist submits a campaign with artwork and pays in test mode", async ({ page }) => {
    await login(page, email, PASSWORD);
    await page.goto("/pricing");
    await page.getByRole("link", { name: "Choose Growth" }).click();
    // Signed in → forwarded straight to the wizard with the package preselected.
    await expect(page).toHaveURL(/\/dashboard\/campaigns\/new\?package=growth/);
    await expect(page.getByRole("radio", { name: /GROWTH/ })).toHaveAttribute("aria-checked", "true");
    await page.goto("/dashboard/campaigns/new?package=premium");
    await expect(page.getByRole("radio", { name: /PREMIUM/ })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("radio", { name: /GROWTH/ }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Artist name")).toHaveValue("Nova Lane");
    await page.getByLabel("Campaign name").fill("Midnight Drive");
    await page.getByLabel("Spotify track URL").fill("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc");
    await page.getByRole("button", { name: "Continue" }).click();
    // Country from profile is preselected; add Germany
    await expect(page.getByRole("button", { name: /Netherlands/ })).toBeVisible();
    await page.getByLabel("Search countries").fill("germ");
    await page.getByLabel("Germany").check();
    await page.getByLabel("Ideal audience").fill("Fans of Tame Impala and Men I Trust, 18–30, festival goers in NL and DE.");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Campaign goals").fill("Reach new listeners in NL and DE and learn which audience responds best.");
    await page.locator('input[name="artwork"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("GROWTH — €79")).toBeVisible();
    await expect(page.getByText("Germany, Netherlands")).toBeVisible();
    await page.getByRole("button", { name: "Submit & continue to payment" }).click();

    await expect(page).toHaveURL(/\/checkout\/test\//);
    await expect(page.getByText("TEST MODE.")).toBeVisible();
    await page.getByRole("button", { name: "Pay €79 (test)" }).click();
    await expect(page).toHaveURL(/\/dashboard\/orders\?paid=ORD-/);
    await expect(page.getByText("Paid", { exact: true })).toBeVisible();

    const [c] = await sql`select id, reference, status, artwork_file_id from campaigns where name = 'Midnight Drive'`;
    expect(c.status).toBe("submitted");
    expect(c.reference).toMatch(/^TB-/);
    expect(c.artwork_file_id).not.toBeNull();
    campaignId = c.id;
    campaignUrl = `/dashboard/campaigns/${c.id}`;
    const mails = (await sql`select template from email_outbox where to_email = ${email}`).map((m) => m.template);
    expect(mails).toContain("campaignSubmitted");
    expect(mails).toContain("paymentConfirmed");
  });

  test("campaign page shows status and no invented statistics", async ({ page }) => {
    await login(page, email, PASSWORD);
    await page.goto(campaignUrl);
    await expect(page.getByRole("heading", { name: "Midnight Drive" })).toBeVisible();
    await expect(page.getByText("No verified results yet")).toBeVisible();
    await expect(page.getByText("Campaign submitted. Our team will review it shortly.")).toBeVisible();
    await expect(page.getByAltText("Artwork for Midnight Drive")).toBeVisible();
    const img = await page.request.get(`/api/files/${(await sql`select artwork_file_id from campaigns where id=${campaignId}`)[0].artwork_file_id}`);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toBe("image/png");
  });

  test("admin reviews, approves and manages the campaign", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Business overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Midnight Drive/ })).toBeVisible();

    await page.goto("/admin/campaigns?status=submitted");
    await page.getByRole("link", { name: "Midnight Drive" }).click();
    await expect(page.getByRole("heading", { name: "Review decision" })).toBeVisible();
    await page.getByPlaceholder(/Optional message to the artist/).fill("Great track, we're excited to work on this!");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Status changed to Approved. The artist was emailed.")).toBeVisible();

    // Plan: manager + dates + progress
    await page.getByLabel("Campaign manager").selectOption({ label: ADMIN.email });
    await page.getByLabel("Start date").fill("2026-01-05");
    await page.getByLabel("End date").fill("2026-01-01");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByText("End date is before the start date.")).toBeVisible();
    await page.getByLabel("End date").fill("2026-02-01");
    await page.getByLabel("Delivery progress (%)").fill("40");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByText("Campaign plan saved.")).toBeVisible();

    // Status → in progress
    await page.getByLabel("New status").selectOption("in_progress");
    await page.getByRole("button", { name: "Update status" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Status changed to In progress." })).toBeVisible();

    // Internal note + public update with a report
    await page.getByLabel("Message", { exact: true }).fill("Artist prefers no TikTok. INTERNAL-ONLY-MARKER");
    await page.getByLabel("Internal note (staff only)").check();
    await page.getByRole("button", { name: "Add to timeline" }).click();
    await expect(page.getByText("Internal note added")).toBeVisible();
    await page.getByLabel("Message", { exact: true }).fill("Your Instagram ads are live. First weekly report attached.");
    await page.locator('input[name="file"]').setInputFiles({ name: "week1.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% e2e report\n") });
    await page.getByRole("button", { name: "Add to timeline" }).click();
    await expect(page.getByText("Update published and emailed to the artist.")).toBeVisible();

    // Metrics: invalid, then two valid periods
    await page.getByLabel("Period start").fill("2026-01-05");
    await page.getByLabel("Period end").fill("2026-01-11");
    await page.getByLabel("Impressions").fill("1000");
    await page.getByLabel("Clicks").fill("5000");
    await page.getByLabel("Source detail").fill("Meta Ads Manager export");
    await page.getByRole("button", { name: "Save verified metrics" }).click();
    await expect(page.getByText("Clicks cannot exceed impressions.")).toBeVisible();
    await page.getByLabel("Clicks").fill("40");
    await page.getByLabel("Ad spend (€)").fill("20,00");
    await page.getByRole("button", { name: "Save verified metrics" }).click();
    await expect(page.getByText("Verified metrics saved.")).toBeVisible();
    await page.getByLabel("Period start").fill("2026-01-12");
    await page.getByLabel("Period end").fill("2026-01-18");
    await page.getByLabel("Impressions").fill("3000");
    await page.getByLabel("Clicks").fill("60");
    await page.getByLabel("Ad spend (€)").fill("30");
    await page.getByLabel("Source detail").fill("Meta Ads Manager export week 2");
    await page.getByRole("button", { name: "Save verified metrics" }).click();
    await expect(page.getByText("Verified metrics saved.")).toBeVisible();

    const mails = (await sql`select template from email_outbox where to_email = ${email}`).map((m) => m.template);
    expect(mails).toContain("campaignApproved");
    expect(mails).toContain("campaignStatus");
  });

  test("artist sees verified results, public updates and report, but never internal notes", async ({ page }) => {
    await login(page, email, PASSWORD);
    await page.goto(campaignUrl);
    await expect(page.getByText("In progress").first()).toBeVisible();
    await expect(page.getByText("40%")).toBeVisible();
    // 4000 impressions, 100 clicks, CTR 2.5%, spend €50, CPC €0.50
    await expect(page.getByText("4,000")).toBeVisible();
    await expect(page.getByText("2.5%")).toBeVisible();
    await expect(page.getByText("€50")).toBeVisible();
    await expect(page.getByText("€0.50")).toBeVisible();
    await expect(page.getByText("Ad platform data").first()).toBeVisible();
    // Spotify visits were never entered → shown as unavailable
    await expect(page.locator("div", { hasText: /^Spotify profile visits/ }).getByText("Not available")).toBeVisible();
    await expect(page.getByText(/no Spotify integration is connected/)).toBeVisible();
    await expect(page.getByText("Your Instagram ads are live.")).toBeVisible();
    await expect(page.getByText("INTERNAL-ONLY-MARKER")).toHaveCount(0);
    const report = page.getByRole("link", { name: "week1.pdf" });
    await expect(report).toBeVisible();
    const res = await page.request.get((await report.getAttribute("href"))!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-disposition"]).toContain("attachment");
    // Dashboard overview
    await page.goto("/dashboard");
    await expect(page.getByText("€79").first()).toBeVisible();
  });

  test("admin refunds the order (two-step confirm)", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/orders");
    const row = page.getByRole("row").filter({ hasText: "Midnight Drive" });
    await row.getByRole("button", { name: "Refund" }).click();
    // First click only arms the button.
    expect((await sql`select o.status from orders o where o.campaign_id = ${campaignId}`)[0].status).toBe("paid");
    await row.getByRole("button", { name: "Confirm refund" }).click();
    await expect(page.getByText("Refund recorded.")).toBeVisible();
    const [o] = await sql`select o.status from orders o join campaigns c on c.id = o.campaign_id where c.id = ${campaignId}`;
    expect(o.status).toBe("refunded");
    await logout(page);
    await login(page, email, PASSWORD);
    await page.goto("/dashboard/orders");
    await expect(page.getByText("Refunded", { exact: true })).toBeVisible();
  });
});
