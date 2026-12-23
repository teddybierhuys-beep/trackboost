import { expect, test } from "@playwright/test";
import { ADMIN, login, sql } from "./helpers";

test("admin creates an internal campaign for an own release, finds curators on Spotify and gets emails prepared", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/campaigns");
  await page.getByRole("link", { name: "Own release" }).click();
  // Only the link, a genre and countries (Netherlands, Belgium, Germany and UK are pre-selected).
  await page.getByLabel("Spotify track link").fill("https://open.spotify.com/track/6bjoowMeRYgtlMGIaLq545?si=abc");
  await page.getByLabel("Genre").selectOption("Indie");
  await page.getByRole("button", { name: "Create and find curators" }).click();
  await expect(page).toHaveURL(/\/pitches\?/);
  await expect(page.getByRole("link", { name: "Winter Love" })).toBeVisible();

  // No order or payment was created.
  const [camp] = await sql`select artist_name, status, target_countries from campaigns where name = 'Winter Love'`;
  expect(camp).toMatchObject({ artist_name: "AirSky Music", status: "approved", target_countries: ["NL", "BE", "DE", "GB"] });
  const orders = await sql`select o.id from orders o join campaigns c on c.id = o.campaign_id where c.name = 'Winter Love'`;
  expect(orders.length).toBe(0);

  // Curators were searched and emails prepared automatically (nothing sent).
  await expect(page.getByText("Curators searched automatically: 1 new curator added to your list. 1 pitch email prepared.")).toBeVisible();
  await expect(page.getByText("good.curator@curators.test").first()).toBeVisible();
  await expect(page.getByText("paid@curators.test")).toHaveCount(0);
  // The email uses the title and artist from Spotify, not the admin account's name.
  const [pitch] = await sql`select p.subject, p.body from curator_pitches p join campaigns c on c.id = p.campaign_id where c.name = 'Winter Love'`;
  expect(pitch.subject).toContain('"Winter Love" by AirSky Music');
  expect(pitch.body).toMatch(/Best regards,\nAirSky Music\n\(sent via TrackBoost\)$/);

  // Searching again finds nothing new: the curator is already in the list.
  await page.getByRole("button", { name: "Find curators" }).click();
  await expect(page.getByText(/3 playlists checked\. 0 new curators/)).toBeVisible();
});

test("only admins can open the own-release form", async ({ page }) => {
  const res = await page.request.get("/admin/campaigns/own-release", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
});

test("release guide is public and a campaign with a release date shows a dated release plan", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('header a[href="/guide"]').first()).toBeVisible();
  await page.goto("/guide");
  await expect(page.getByRole("heading", { name: "How to release a song, step by step" })).toBeVisible();
  await expect(page.getByText(/never pay for a placement/)).toBeVisible();

  const [c] = await sql`select id from campaigns where name = 'Winter Love' limit 1`;
  await sql`update campaigns set release_date = '2027-01-08' where id = ${c.id}`;
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/dashboard/campaigns/${c.id}`);
  await expect(page.getByRole("heading", { name: "Your release plan" })).toBeVisible();
  await expect(page.getByText("Pitch it in Spotify for Artists")).toBeVisible();
  await expect(page.getByRole("list", { name: "Release plan" }).getByText("· 1 Jan 2027", { exact: true })).toBeVisible();
});

test("Playlist Pitch package: money-back rule on pricing and terms, artist sees contacted curators without emails", async ({ page }) => {
  await page.goto("/pricing");
  const card = page.locator("div.rounded-2xl").filter({ hasText: "PLAYLIST PITCH" });
  await expect(card.getByText("€49")).toBeVisible();
  await expect(card.getByText(/Money back if we contact fewer than 20 curators/)).toBeVisible();
  await expect(card.getByText(/Advertising spend/)).toHaveCount(0);
  await page.goto("/terms");
  await expect(page.getByText(/If we contact fewer than 20 curators for your track within 28 days/)).toBeVisible();

  // A sent pitch with a reply shows up for the artist (the admin owns the Winter Love campaign).
  const [c] = await sql`select id from campaigns where name = 'Winter Love' limit 1`;
  await sql`update curator_pitches set status = 'sent', sent_at = now() - interval '2 days' where campaign_id = ${c.id}`;
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/campaigns/${c.id}/pitches`);
  await page.getByLabel(/Reply from/).first().selectOption("added");
  await page.waitForTimeout(500);
  await page.goto(`/dashboard/campaigns/${c.id}`);
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Curators contacted" }) });
  await expect(section.getByText("Indie Nederland Fresh")).toBeVisible();
  await expect(section.getByText("Added to playlist")).toBeVisible();
  await expect(page.getByText("good.curator@curators.test")).toHaveCount(0);
});

test("Resend delivery reports: signed webhook marks a pitch bounced, unsigned calls are refused", async ({ page, request }) => {
  const { createHmac } = await import("node:crypto");
  const [p] = await sql`select p.id, p.campaign_id from curator_pitches p join campaigns c on c.id = p.campaign_id join curators k on k.id = p.curator_id where c.name = 'Winter Love' and p.status = 'sent' and k.playlist_name = 'Indie Nederland Fresh' limit 1`;
  const [o] = await sql`insert into email_outbox (to_email, template, subject, html, text, status, provider, provider_id)
    values ('good.curator@curators.test', 'curator_pitch', 'Pitch', '<p>x</p>', 'x', 'sent', 'resend', 're_e2e_bounce') returning id`;
  await sql`update curator_pitches set outbox_id = ${o.id} where id = ${p.id}`;

  const send = (type: string, signed = true) => {
    const body = JSON.stringify({ type, created_at: new Date().toISOString(), data: { email_id: "re_e2e_bounce" } });
    const id = `msg_${type}`;
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac("sha256", Buffer.from("e2e-resend-secret")).update(`${id}.${ts}.${body}`).digest("base64");
    return request.post("/api/webhooks/resend", { data: body, headers: { "content-type": "application/json", "svix-id": id, "svix-timestamp": ts, "svix-signature": signed ? `v1,${sig}` : "v1,forged" } });
  };
  expect((await send("email.bounced", false)).status()).toBe(400);
  expect((await send("email.bounced")).status()).toBe(200);
  expect((await send("email.delivered")).status()).toBe(200); // late event: must not undo the bounce
  const [row] = await sql`select delivery_status from email_outbox where id = ${o.id}`;
  expect(row.delivery_status).toBe("bounced");

  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/campaigns/${p.campaign_id}/pitches`);
  await expect(page.getByText("Bounced: not delivered")).toBeVisible();
  await page.goto(`/dashboard/campaigns/${p.campaign_id}`);
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Curators contacted" }) });
  await expect(section.getByText("Indie Nederland Fresh")).toHaveCount(0);
});
