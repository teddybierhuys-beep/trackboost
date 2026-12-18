import { expect, test } from "@playwright/test";
import { ADMIN, PASSWORD, createPaidCampaign, login, logout, register, sql, uniqueEmail, verifyEmail } from "./helpers";

test.describe.serial("access control and data isolation", () => {
  const alice = uniqueEmail("alice");
  const bob = uniqueEmail("bob");
  let aliceCampaign = "";
  let aliceArtwork = "";

  test("setup: Alice has a campaign", async ({ page }) => {
    await register(page, { name: "Alice", email: alice });
    await verifyEmail(page, alice);
    await createPaidCampaign(page, "Alice Secret Song");
    const [c] = await sql`select id from campaigns where name = 'Alice Secret Song'`;
    aliceCampaign = c.id;
    const [f] = await sql`insert into files (owner_id, purpose, filename, mime_type, size_bytes, data) select user_id, 'artwork', 'a.png', 'image/png', 1, '\\x89'::bytea from campaigns where id = ${aliceCampaign} returning id`;
    aliceArtwork = f.id;
    await sql`update campaigns set artwork_file_id = ${aliceArtwork} where id = ${aliceCampaign}`;
    await sql`insert into campaign_updates (campaign_id, kind, visibility, body) values (${aliceCampaign}, 'note', 'internal', 'staff only')`;
  });

  test("signed-out visitors are sent to login", async ({ page, request }) => {
    for (const path of ["/dashboard", "/dashboard/campaigns", "/admin", "/admin/packages"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/);
    }
    expect((await request.get(`/api/files/${aliceArtwork}`)).status()).toBe(404);
    expect((await request.get("/dashboard/profile/export", { maxRedirects: 0 })).status()).toBe(307);
  });

  test("another artist cannot see Alice's campaign, files or orders", async ({ page }) => {
    await register(page, { name: "Bob", email: bob });
    await page.goto(`/dashboard/campaigns/${aliceCampaign}`);
    await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
    await expect(page.getByText("Alice Secret Song")).toHaveCount(0);
    expect((await page.request.get(`/api/files/${aliceArtwork}`)).status()).toBe(404);
    await page.goto("/dashboard/orders");
    await expect(page.getByText("No orders yet")).toBeVisible();
    const exported = await (await page.request.get("/dashboard/profile/export")).json();
    expect(exported.account.email).toBe(bob);
    expect(JSON.stringify(exported)).not.toContain("Alice Secret Song");
  });

  test("artists cannot open the admin area", async ({ page }) => {
    await login(page, bob, PASSWORD);
    for (const path of ["/admin", "/admin/campaigns", `/admin/campaigns/${aliceCampaign}`, "/admin/artists", "/admin/packages", "/admin/curators", `/admin/campaigns/${aliceCampaign}/pitches`]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/dashboard$/);
    }
  });

  test("artist data export never includes internal notes", async ({ page }) => {
    await login(page, alice, PASSWORD);
    const exported = await (await page.request.get("/dashboard/profile/export")).json();
    expect(exported.campaigns.map((c: { name: string }) => c.name)).toContain("Alice Secret Song");
    expect(JSON.stringify(exported)).not.toContain("staff only");
    expect(JSON.stringify(exported)).not.toContain("password");
  });

  test("campaign managers can manage campaigns but not packages, content or refunds", async ({ page }) => {
    await sql`update users set role = 'manager' where email = ${bob}`;
    await login(page, bob, PASSWORD);
    await page.goto(`/admin/campaigns/${aliceCampaign}`);
    await expect(page.getByRole("heading", { name: "Alice Secret Song" })).toBeVisible();
    await expect(page.getByText("staff only", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Refund" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open curator pitches →" })).toHaveCount(0);
    for (const path of ["/admin/packages", "/admin/content", "/admin/orders", "/admin/emails", "/admin/curators", "/admin/curators/new", `/admin/campaigns/${aliceCampaign}/pitches`]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin$/);
    }
    await sql`update users set role = 'artist' where email = ${bob}`;
  });

  test("the test checkout only works for the order's owner", async ({ page }) => {
    const [o] = await sql`insert into orders (reference, user_id, campaign_id, package_name, amount_cents) select 'ORD-E2EOWNER', user_id, id, 'GROWTH', 7900 from campaigns where id = ${aliceCampaign} returning id`;
    const [p] = await sql`insert into payments (order_id, provider, provider_ref, amount_cents) values (${o.id}, 'test', 'test_owner_check', 7900) returning id`;
    await login(page, bob, PASSWORD);
    await page.goto(`/checkout/test/${p.id}`);
    await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
    const [after] = await sql`select status from orders where id = ${o.id}`;
    expect(after.status).toBe("pending");
  });

  test("artists can delete their own account (GDPR); orders are kept anonymised", async ({ page }) => {
    await login(page, alice, PASSWORD);
    await page.goto("/dashboard/profile");
    await page.getByLabel("Your password").fill("wrong-password-1");
    await page.getByLabel('Type "DELETE" to confirm').fill("DELETE");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page.getByText("Password is incorrect.")).toBeVisible();
    await page.getByLabel("Your password").fill(PASSWORD);
    await page.getByLabel('Type "DELETE" to confirm').fill("DELETE");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page).toHaveURL(/account-deleted=1/);
    expect(await sql`select 1 from users where email = ${alice}`).toHaveLength(0);
    expect(await sql`select 1 from campaigns where id = ${aliceCampaign}`).toHaveLength(0);
    const orders = await sql`select user_id from orders where reference = 'ORD-E2EOWNER'`;
    expect(orders[0].user_id).toBeNull();
  });

  test("admin can still sign in (sanity)", async ({ page }) => {
    await logout(page);
    await login(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
  });
});
