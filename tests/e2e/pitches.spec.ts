import { expect, test } from "@playwright/test";
import { ADMIN, createPaidCampaign, login, logout, register, sql, uniqueEmail, verifyEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

const artist = uniqueEmail("pitch-artist");
let campaignId = "";
const stamp = Date.now();
const mail = (tag: string) => `${tag}-${stamp}@curators.test`;
const pl = (n: number) => `https://open.spotify.com/playlist/E2Eplaylist${String(stamp).slice(-6)}0000${n}`.slice(0, 56);

test("setup: an approved campaign and some curators", async ({ page }) => {
  await register(page, { name: "Pitch Artist", email: artist });
  await verifyEmail(page, artist);
  await createPaidCampaign(page, "Pitch Song");
  const [c] = await sql`select id from campaigns where name = 'Pitch Song' order by created_at desc limit 1`;
  campaignId = c.id;
  await sql`insert into curators (name, email, playlist_name, playlist_url, submission_source, genres, countries) values
    ('Match One', ${mail("match1")}, 'Indie NL', ${pl(1)}, 'Description: submissions welcome', '["Indie"]', '["NL"]'),
    ('Any Genre', ${mail("any")}, 'Everything', ${pl(2)}, 'Description: send me music', '[]', '[]'),
    ('Techno Only', ${mail("techno")}, 'Techno', ${pl(3)}, 'Description: techno submissions', '["Techno"]', '[]'),
    ('Germany Only', ${mail("de")}, 'DE Indie', ${pl(4)}, 'Description: submissions', '["Indie"]', '["DE"]')`;
  await sql`insert into curators (name, email, playlist_name, playlist_url, submission_source, opted_out) values
    ('Opted Out', ${mail("optout")}, 'No mail', ${pl(5)}, 'Description: submissions', true)`;
});

test("pitches are only prepared for approved campaigns", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/campaigns/${campaignId}/pitches`);
  await expect(page.getByText("Approve the campaign first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Prepare emails" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send all" })).toBeDisabled();
});

test("admin adds a curator with the form", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/curators/new");
  await page.getByLabel("Curator name").fill("Form Curator");
  await page.getByLabel("Email address").fill("not-an-email");
  await page.getByLabel("Playlist name").fill("Form List");
  await page.getByLabel("Spotify playlist link").fill("https://example.com/list");
  await page.getByRole("button", { name: "Save curator" }).click();
  await expect(page.getByText("Use a Spotify playlist link")).toBeVisible();
  await expect(page.getByText("Say where the curator publicly asks")).toBeVisible();
  await page.getByLabel("Email address").fill(mail("form"));
  await page.getByLabel("Spotify playlist link").fill(pl(6));
  await page.getByLabel("Where do they ask for submissions?").fill("Bio says: indie submissions via email");
  await page.getByLabel("Indie", { exact: true }).check();
  await page.getByRole("button", { name: "Save curator" }).click();
  await expect(page).toHaveURL(/\/admin\/curators\?saved=1/);
  await expect(page.getByRole("link", { name: "Form Curator" })).toBeVisible();
});

test("prepare, edit, untick and send with limits", async ({ page }) => {
  await sql`update campaigns set status = 'approved' where id = ${campaignId}`;
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/campaigns/${campaignId}`);
  await page.getByRole("link", { name: "Open curator pitches →" }).click();
  await page.getByRole("button", { name: "Prepare emails" }).click();
  // Match One, Any Genre, Form Curator (+ curators from other specs with no genre/country limits).
  await expect(page.getByText(/pitch emails? prepared/)).toBeVisible();
  const mine = await sql`select c.email from curator_pitches p join curators c on c.id = p.curator_id where p.campaign_id = ${campaignId}`;
  const emails = mine.map((r) => r.email);
  expect(emails).toEqual(expect.arrayContaining([mail("match1"), mail("any"), mail("form")]));
  expect(emails).not.toContain(mail("techno"));
  expect(emails).not.toContain(mail("de"));
  expect(emails).not.toContain(mail("optout"));
  // Keep this test independent of other curators: deselect everything that isn't ours.
  await sql`update curator_pitches p set selected = false from curators c where c.id = p.curator_id and p.campaign_id = ${campaignId} and c.email not in (${mail("match1")}, ${mail("any")}, ${mail("form")})`;
  await page.reload();

  // Edit the text of one email.
  const item = page.getByRole("listitem").filter({ hasText: mail("match1") });
  await item.getByText("Match One", { exact: true }).click();
  const box = item.getByLabel("Message");
  await expect(box).toContainText("No payment is involved");
  await box.fill(`${await box.inputValue()}\nP.S. Edited by e2e.`);
  await item.getByRole("button", { name: "Save text" }).click();
  await expect(item.getByText("Saved.")).toBeVisible();

  // Untick "Any Genre".
  await page.getByLabel("Send to Any Genre").uncheck();
  await expect.poll(async () => (await sql`select p.selected from curator_pitches p join curators c on c.id = p.curator_id where c.email = ${mail("any")}`)[0].selected).toBe(false);

  await page.reload();
  await expect(page.locator("p", { hasText: "selected email" })).toContainText("2 selected emails ready.");
  await page.getByRole("button", { name: "Send all" }).click();
  await page.getByRole("button", { name: "Yes, send" }).click();
  await expect(page.getByText("Done: all selected emails have been sent.")).toBeVisible({ timeout: 20_000 });

  const out = await sql`select to_email, text from email_outbox where template = 'curatorPitch' and to_email like ${"%-" + stamp + "@curators.test"} order by created_at`;
  expect(out.map((r) => r.to_email).sort()).toEqual([mail("form"), mail("match1")].sort());
  expect(out.find((r) => r.to_email === mail("match1"))!.text).toContain("P.S. Edited by e2e.");
  for (const r of out) expect(r.text).toContain('Reply "stop"');

  // Daily limit is 2 in tests: the unticked email can't go out today.
  await page.getByLabel("Send to Any Genre").check();
  await page.reload();
  await expect(page.getByRole("button", { name: "Send all" })).toBeDisabled();
  await expect(page.getByText("2 of 2 sent in the last 24 hours")).toBeVisible();
});

test("a curator never gets the same track twice", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/campaigns/${campaignId}/pitches`);
  const before = await sql`select count(*)::int as n from curator_pitches where campaign_id = ${campaignId}`;
  await page.getByRole("button", { name: "Prepare emails" }).click();
  await expect(page.getByText(/No new emails: everyone who fits/)).toBeVisible();
  const after = await sql`select count(*)::int as n from curator_pitches where campaign_id = ${campaignId}`;
  expect(after[0].n).toBe(before[0].n);
  // The database refuses a second pitch of the same track to the same curator.
  await expect(sql`insert into curator_pitches (campaign_id, curator_id, track_id, subject, body)
    select ${campaignId}, id, '4uLU6hMCjMI75M1A2tKUQC', 'x', 'y' from curators where email = ${mail("match1")}`).rejects.toThrow(/unique/);
});

test("opting out removes unsent drafts", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/curators");
  const row = page.getByRole("row").filter({ hasText: mail("any") });
  await row.getByRole("button", { name: "Mark as opted out" }).click();
  await expect(row.getByRole("button", { name: "Allow emails again" })).toBeVisible();
  const [p] = await sql`select p.status from curator_pitches p join curators c on c.id = p.curator_id where c.email = ${mail("any")}`;
  expect(p.status).toBe("skipped");
  await logout(page);
});
