import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  campaignMetrics,
  campaignUpdates,
  campaigns,
  files,
  orders,
  packages,
  users,
  type CampaignStatus,
} from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { isStaff } from "@/lib/auth/guards";

/**
 * Data access for campaigns. All functions that take a `viewer` enforce that
 * artists only ever see their own campaigns and never see internal notes.
 */

export async function listArtistCampaigns(userId: string) {
  return db.select().from(campaigns).where(eq(campaigns.userId, userId)).orderBy(desc(campaigns.createdAt));
}

/** Returns the campaign if the viewer may see it, otherwise null (never reveals existence). */
export async function getCampaignForViewer(id: string, viewer: SessionUser) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db
    .select({ campaign: campaigns, pkg: packages })
    .from(campaigns)
    .leftJoin(packages, eq(packages.id, campaigns.packageId))
    .where(eq(campaigns.id, id));
  if (!row) return null;
  if (row.campaign.userId !== viewer.id && !isStaff(viewer)) return null;
  return row;
}

export async function getCampaignTimeline(campaignId: string, viewer: SessionUser) {
  const where = isStaff(viewer)
    ? eq(campaignUpdates.campaignId, campaignId)
    : and(eq(campaignUpdates.campaignId, campaignId), eq(campaignUpdates.visibility, "artist"));
  return db
    .select({
      update: campaignUpdates,
      authorEmail: users.email,
      fileName: files.filename,
    })
    .from(campaignUpdates)
    .leftJoin(users, eq(users.id, campaignUpdates.authorId))
    .leftJoin(files, eq(files.id, campaignUpdates.fileId))
    .where(where)
    .orderBy(desc(campaignUpdates.createdAt));
}

export async function getCampaignMetrics(campaignId: string) {
  return db
    .select()
    .from(campaignMetrics)
    .where(eq(campaignMetrics.campaignId, campaignId))
    .orderBy(asc(campaignMetrics.periodStart));
}

export async function getCampaignOrders(campaignId: string) {
  return db.select().from(orders).where(eq(orders.campaignId, campaignId)).orderBy(desc(orders.createdAt));
}

export async function addTimelineEntry(entry: {
  campaignId: string;
  authorId: string | null;
  kind: "status_change" | "progress" | "note" | "report";
  visibility: "artist" | "internal";
  body: string;
  fileId?: string | null;
}) {
  await db.insert(campaignUpdates).values({ ...entry, fileId: entry.fileId ?? null });
}

export async function countByStatus(statuses: CampaignStatus[], userId?: string) {
  const rows = await db
    .select({ id: campaigns.id })
    .from(campaigns)
    .where(userId ? and(inArray(campaigns.status, statuses), eq(campaigns.userId, userId)) : inArray(campaigns.status, statuses));
  return rows.length;
}

export { summarizeMetrics } from "./metrics";
