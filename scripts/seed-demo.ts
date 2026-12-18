/**
 * Adds clearly-marked FICTIONAL demo data (one artist with campaigns, updates
 * and metrics) so you can see what the dashboards look like.
 *
 * Only runs when DEMO_MODE=true. Never run this against a production database.
 * Usage: npm run db:seed:demo
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";
import { curatorMatches, defaultPitch, spotifyTrackId } from "../src/lib/pitch-text";

const DEMO_EMAIL = "demo.artist@trackboost.test";
const DEMO_PASSWORD = "Demo-artist-2026";
const DEMO = "DEMO DATA (fictional)";

async function main() {
  if (process.env.DEMO_MODE !== "true") throw new Error("Refusing to seed demo data: set DEMO_MODE=true (never in production).");
  const pg = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
  const db = drizzle(pg, { schema: s });

  const existing = await db.select().from(s.users).where(eq(s.users.email, DEMO_EMAIL));
  if (existing.length) {
    console.log("Demo data already present.");
    return pg.end();
  }
  const pkgs = await db.select().from(s.packages);
  const growth = pkgs.find((p) => p.slug === "growth") ?? pkgs[0];
  const premium = pkgs.find((p) => p.slug === "premium") ?? pkgs[0];
  if (!growth) throw new Error("Run npm run db:seed first (no packages).");
  const [admin] = await db.select().from(s.users).where(eq(s.users.role, "admin"));

  const [u] = await db.insert(s.users).values({ email: DEMO_EMAIL, passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12), emailVerifiedAt: new Date() }).returning();
  await db.insert(s.artistProfiles).values({ userId: u.id, artistName: "Luma Rivers (demo)", country: "NL", genre: "Indie", instagramUrl: "https://instagram.com/example", bio: "Fictional demo artist used to preview TrackBoost." });

  const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
  const mk = async (name: string, pkg: typeof growth, status: s.CampaignStatus, start: number | null, progress: number, ref: string) => {
    const [c] = await db.insert(s.campaigns).values({
      reference: ref, userId: u.id, packageId: pkg.id, packageName: pkg.name, packagePriceCents: pkg.priceCents, name,
      artistName: "Luma Rivers (demo)", spotifyTrackUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", genre: "Indie",
      targetCountries: ["NL", "BE", "DE"], audienceDescription: "Indie-pop listeners aged 18–30 who follow artists like Men I Trust and Clairo.",
      goals: "Reach new listeners in the Benelux and Germany ahead of the debut EP.", status, managerId: admin?.id ?? null,
      startDate: start === null ? null : day(start), endDate: start === null ? null : day(start + 28), progress, submittedAt: new Date(Date.now() - 20 * 864e5),
    }).returning();
    const [o] = await db.insert(s.orders).values({ reference: `ORD-DEMO${ref.slice(-4)}`, userId: u.id, campaignId: c.id, packageName: pkg.name, amountCents: pkg.priceCents, status: "paid", paidAt: new Date(Date.now() - 19 * 864e5) }).returning();
    await db.insert(s.payments).values({ orderId: o.id, provider: "test", providerRef: `test_demo_${ref}`, amountCents: pkg.priceCents, status: "succeeded" });
    return c;
  };
  const live = await mk("Golden Hour", growth, "in_progress", -14, 55, "TB-DEMO01");
  await mk("Paper Planes", premium, "under_review", null, 0, "TB-DEMO02");
  await mk("Neon Tides", growth, "completed", -70, 100, "TB-DEMO03");

  await db.insert(s.campaignUpdates).values([
    { campaignId: live.id, authorId: admin?.id, kind: "status_change", visibility: "artist", body: "Status changed to Approved.\n\nGreat track — we'll focus on Instagram Reels in NL and DE.", createdAt: new Date(Date.now() - 16 * 864e5) },
    { campaignId: live.id, authorId: admin?.id, kind: "progress", visibility: "artist", body: "Ads are live on Instagram and Facebook. First results next week.", createdAt: new Date(Date.now() - 13 * 864e5) },
    { campaignId: live.id, authorId: admin?.id, kind: "progress", visibility: "artist", body: "Week 1 done. The 18–24 audience in Germany responds best; we've shifted budget there.", createdAt: new Date(Date.now() - 6 * 864e5) },
    { campaignId: live.id, authorId: admin?.id, kind: "note", visibility: "internal", body: "Artist prefers no TikTok for this release.", createdAt: new Date(Date.now() - 12 * 864e5) },
  ]);
  const weeks = [[-14, 8200, 148, 4200], [-7, 11900, 231, 5000], [0, 14100, 302, 5200]];
  await db.insert(s.campaignMetrics).values(weeks.map(([o, imp, clk, spend]) => ({
    campaignId: live.id, periodStart: day(o), periodEnd: day(o + 6), impressions: imp, clicks: clk, adSpendCents: spend,
    source: "manual" as const, sourceDetail: DEMO, enteredBy: admin?.id ?? null,
  })));
  // Fictional curators (example.com addresses never receive email) to preview curator pitches.
  const curatorDemo: [string, string, string[], string[], number | null][] = [
    ["Indie Nights (demo)", "indie-nights", ["Indie", "Alternative"], ["NL", "BE"], 4200],
    ["Fresh Finds NL (demo)", "fresh-finds-nl", ["Indie", "Pop"], ["NL"], 1800],
    ["Bedroom Pop Club (demo)", "bedroom-pop", ["Indie", "Pop", "Lo-fi"], [], 12600],
    ["Berlin Late Night (demo)", "berlin-late-night", ["Electronic", "Techno"], ["DE"], null],
  ];
  const demoCurators = await db.insert(s.curators).values(curatorDemo.map(([name, slug, genres, countries, followers], i) => ({
    name, email: `${slug}@example.com`, playlistName: name.replace(" (demo)", "") + " (demo)",
    playlistUrl: `https://open.spotify.com/playlist/DEMOplaylist000000000${i + 1}`,
    submissionSource: `${DEMO}: playlist description says "Submissions welcome, email me".`,
    genres, countries, followers, notes: DEMO, createdBy: admin?.id ?? null,
  }))).returning();
  // Ready-made (unsent) pitch emails for the running demo campaign, so admins see them right away.
  const trackId = spotifyTrackId(live.spotifyTrackUrl)!;
  await db.insert(s.curatorPitches).values(demoCurators.filter((cur) => curatorMatches(cur, live)).map((cur) => ({
    campaignId: live.id, curatorId: cur.id, trackId,
    ...defaultPitch({ curatorName: cur.name, playlistName: cur.playlistName, trackTitle: live.name, artistName: live.artistName, genre: live.genre, spotifyTrackUrl: live.spotifyTrackUrl, senderName: "The TrackBoost team" }),
  })));
  console.log(`✓ Demo data added. Sign in as ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  await pg.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
