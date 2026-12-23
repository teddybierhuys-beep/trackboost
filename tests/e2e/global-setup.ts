import { execSync } from "node:child_process";
import http from "node:http";
import postgres from "postgres";
import { TEST_DB } from "../../playwright.config";

/** Wipes the test database, applies migrations and seeds packages + admin. */
export default async function globalSetup() {
  if (!/test/i.test(TEST_DB)) throw new Error(`Refusing to wipe a database whose URL doesn't contain "test": ${TEST_DB}`);
  const sql = postgres(TEST_DB, { max: 1, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;`);
  await sql.end();
  const env = { ...process.env, DATABASE_URL: TEST_DB, ADMIN_EMAIL: "admin@e2e.test", ADMIN_PASSWORD: "Admin-Password-123" };
  execSync("npx tsx scripts/migrate.ts", { env, stdio: "inherit" });
  execSync("npx tsx scripts/seed.ts", { env, stdio: "inherit" });

  // A tiny fake Spotify API for the "Find curators" test (the app's SPOTIFY_*_URL point here).
  const playlist = (id: string, name: string, description: string) => ({
    id, name, description, external_urls: { spotify: `https://open.spotify.com/playlist/${id}` },
    owner: { id: `owner-${id}`, display_name: `${name} curator` }, tracks: { total: 80 },
  });
  const PLAYLISTS = [
    playlist("FakeGoodPlaylist000001", "Indie Nederland Fresh", "New indie from the Netherlands. Submissions: good.curator@curators.test"),
    playlist("FakePaidPlaylist000002", "Indie Paid Promo", "Submit via paid@curators.test - fee €10 per track"),
    playlist("FakeNoMailPlaylist0003", "Indie Chill", "Just good songs"),
  ];
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url?.startsWith("/api/token")) return res.end(JSON.stringify({ access_token: "fake", expires_in: 3600 }));
    if (req.url?.startsWith("/v1/search")) {
      const offset = Number(new URL(req.url, "http://x").searchParams.get("offset") ?? 0);
      return res.end(JSON.stringify({ playlists: { items: offset === 0 ? PLAYLISTS : [] } }));
    }
    if (req.url?.startsWith("/v1/tracks/6bjoowMeRYgtlMGIaLq545")) return res.end(JSON.stringify({ name: "Winter Love", artists: [{ name: "AirSky Music" }] }));
    if (req.url?.startsWith("/v1/playlists/")) return res.end(JSON.stringify({ followers: { total: 1234 } }));
    res.statusCode = 404;
    res.end("{}");
  });
  await new Promise<void>((r) => server.listen(3199, r));
  return async () => { server.close(); };
}
