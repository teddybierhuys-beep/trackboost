import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { artistProfiles, campaignMetrics, campaignUpdates, campaigns, orders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";

/** GDPR data export: everything we hold about the signed-in user, as JSON. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const [account] = await db
    .select({ id: users.id, email: users.email, role: users.role, emailVerifiedAt: users.emailVerifiedAt, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
    .from(users)
    .where(eq(users.id, user.id));
  const [profile] = await db.select().from(artistProfiles).where(eq(artistProfiles.userId, user.id));
  const myCampaigns = await db.select().from(campaigns).where(eq(campaigns.userId, user.id));
  const ids = myCampaigns.map((c) => c.id);
  const updates = ids.length ? (await db.select().from(campaignUpdates).where(inArray(campaignUpdates.campaignId, ids))).filter((u) => u.visibility === "artist") : [];
  const metrics = ids.length ? await db.select().from(campaignMetrics).where(inArray(campaignMetrics.campaignId, ids)) : [];
  const myOrders = await db.select().from(orders).where(eq(orders.userId, user.id));
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), account, profile, campaigns: myCampaigns, campaignUpdates: updates, campaignMetrics: metrics, orders: myOrders }, null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="trackboost-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
