/**
 * Seeds the essentials: the three starting packages and the first admin user.
 * Safe to run more than once. Usage: npm run db:seed
 *
 * Needs ADMIN_EMAIL and ADMIN_PASSWORD in .env.local (or the environment).
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";

const PACKAGES = [
  {
    slug: "basic", name: "BASIC", priceCents: 2900, sortOrder: 1, isHighlighted: false,
    tagline: "A professional look at your music and a clear plan to promote it.",
    features: ["Music profile review", "Campaign recommendations", "Basic promotion strategy", "Campaign report"],
    adSpendNote: "No ads are run in this package.",
  },
  {
    slug: "growth", name: "GROWTH", priceCents: 7900, sortOrder: 2, isHighlighted: true,
    tagline: "We set up and monitor a social promotion campaign for your release.",
    features: ["Campaign planning", "Social media promotion setup", "Creative recommendations", "Campaign monitoring", "Performance report"],
    adSpendNote: "Ad budget is agreed with you separately before launch.",
  },
  {
    slug: "playlist-pitch", name: "PLAYLIST PITCH", priceCents: 4900, sortOrder: 2, isHighlighted: false, kind: "outreach",
    tagline: "We pitch your song to at least 20 fitting playlist curators. If we can't, you get your money back.",
    features: [
      "Suitability check of your track (full refund if it isn't a fit)",
      "Personal pitch to at least 20 curators who publicly invite submissions",
      "Overview of every curator contacted and their reply",
      "Help with your own Spotify for Artists pitch",
      "No payments to curators, no guaranteed placements",
    ],
    adSpendNote: "",
  },
  {
    slug: "premium", name: "PREMIUM", priceCents: 14900, sortOrder: 3, isHighlighted: false,
    tagline: "Full campaign management with multiple creatives and ongoing optimisation.",
    features: ["Full campaign management", "Multiple advertising creatives", "Audience targeting", "Campaign optimization", "Detailed performance report"],
    adSpendNote: "Ad budget is agreed with you separately before launch.",
  },
];

async function main() {
  const pg = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
  const db = drizzle(pg, { schema: s });

  for (const p of PACKAGES) {
    await db.insert(s.packages).values({ ...p, durationDays: 28, adSpendIncluded: false }).onConflictDoNothing({ target: s.packages.slug });
  }
  console.log("✓ Packages ready");

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("! ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin user created");
  } else if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  } else {
    const existing = await db.select().from(s.users).where(sql`lower(${s.users.email}) = ${email}`);
    if (existing.length) {
      await db.update(s.users).set({ role: "admin" }).where(sql`lower(${s.users.email}) = ${email}`);
      console.log(`✓ Admin exists: ${email}`);
      // Recovery for a locked-out owner: set ADMIN_PASSWORD_RESET=true for ONE deploy,
      // then set it back to false. Resets the password to ADMIN_PASSWORD and signs out everywhere.
      if (process.env.ADMIN_PASSWORD_RESET === "true") {
        await db.update(s.users).set({ passwordHash: await bcrypt.hash(password, 12) }).where(eq(s.users.id, existing[0].id));
        await db.delete(s.sessions).where(eq(s.sessions.userId, existing[0].id));
        console.log(`! Admin password reset from ADMIN_PASSWORD for ${email}. Set ADMIN_PASSWORD_RESET=false now.`);
      }
    } else {
      const [u] = await db
        .insert(s.users)
        .values({ email, passwordHash: await bcrypt.hash(password, 12), role: "admin", emailVerifiedAt: new Date() })
        .returning();
      await db.insert(s.artistProfiles).values({ userId: u.id, artistName: "TrackBoost Admin" });
      console.log(`✓ Admin created: ${email}`);
    }
  }
  await pg.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
