import { expect, test } from "@playwright/test";
import { ADMIN, login, sql } from "./helpers";

test("admin creates an internal campaign for an own release, finds curators on Spotify and gets emails prepared", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/campaigns");
  await page.getByRole("link", { name: "Own release (internal)" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Campaign name").fill("Winterlove E2E");
  await page.getByLabel("Artist name").fill("Air Sky Music");
  await page.getByLabel("Spotify track URL").fill("https://open.spotify.com/track/09LkHm0LtyYjf6pTaqvk6q");
  await page.getByLabel("Genre").selectOption("Indie");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Search countries").fill("Nether");
  await page.getByLabel("Netherlands").check();
  await page.getByLabel("Ideal audience").fill("Indie listeners in the Netherlands who like dreamy pop.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Campaign goals").fill("Test the curator outreach with our own winter single.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/Internal campaign/).check();
  await page.getByRole("button", { name: "Create internal campaign" }).click();
  await expect(page).toHaveURL(/\/pitches\?/);

  // No order or payment was created.
  const orders = await sql`select o.id from orders o join campaigns c on c.id = o.campaign_id where c.name = 'Winterlove E2E'`;
  expect(orders.length).toBe(0);

  // Curators were searched and emails prepared automatically (nothing sent).
  await expect(page.getByText("Curators searched automatically: 1 new curator added to your list. 1 pitch email prepared.")).toBeVisible();
  await expect(page.getByText("good.curator@curators.test").first()).toBeVisible();
  await expect(page.getByText("paid@curators.test")).toHaveCount(0);

  // Searching again finds nothing new: the curator is already in the list.
  await page.getByRole("button", { name: "Find curators" }).click();
  await expect(page.getByText(/3 playlists checked\. 0 new curators/)).toBeVisible();
});
