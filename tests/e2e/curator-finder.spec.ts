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
