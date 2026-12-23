import "server-only";
import { and, asc, count, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox, campaigns, curatorPitches, curators, type Campaign } from "@/db/schema";
import { env } from "@/lib/env";
import { deliverEmail } from "@/lib/email";
import { curatorMatches, defaultPitch, renamePitch, renderPitch, spotifyTrackId } from "@/lib/pitch-text";
import { spotifyConfigured, trackInfo } from "@/lib/spotify";
import { themeTerms } from "@/lib/curator-finder";

/** Campaigns we pitch for: approved and running ones (never drafts or unreviewed submissions). */
export const PITCHABLE_STATUSES = ["approved", "in_progress"] as const;
export const isPitchable = (c: Pick<Campaign, "status">) => (PITCHABLE_STATUSES as readonly string[]).includes(c.status);

/** Arbitrary but fixed key for the Postgres advisory lock that serialises sending. */
const SEND_LOCK_KEY = 74_201_917;

export function pitchLimits() {
  const { PITCH_DAILY_LIMIT, PITCH_INTERVAL_SECONDS } = env();
  return { daily: PITCH_DAILY_LIMIT, intervalSeconds: PITCH_INTERVAL_SECONDS };
}

const dayAgo = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

/** Pitches sent (or being sent) in the last 24 hours, across all campaigns. */
export async function sentInLast24h(): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(curatorPitches)
    .where(and(inArray(curatorPitches.status, ["sent", "sending", "failed"]), isNotNull(curatorPitches.sentAt), gte(curatorPitches.sentAt, dayAgo())));
  return r?.n ?? 0;
}

/** A pitch stuck in "sending" (e.g. the server restarted mid-send) is marked failed after 10 minutes. */
async function releaseStuckPitches() {
  await db
    .update(curatorPitches)
    .set({ status: "failed", error: "Sending was interrupted. Check the Email outbox before trying again." })
    .where(and(eq(curatorPitches.status, "sending"), sql`${curatorPitches.sentAt} < now() - interval '10 minutes'`));
}

export async function getCampaignPitches(campaignId: string) {
  await releaseStuckPitches();
  return db
    .select({ pitch: curatorPitches, curator: curators, delivery: emailOutbox.deliveryStatus })
    .from(curatorPitches)
    .innerJoin(curators, eq(curators.id, curatorPitches.curatorId))
    .leftJoin(emailOutbox, eq(emailOutbox.id, curatorPitches.outboxId))
    .where(eq(curatorPitches.campaignId, campaignId))
    .orderBy(asc(curatorPitches.createdAt), asc(curators.name));
}

/**
 * Creates draft pitches for every matching curator who has not opted out and
 * has never been pitched this track. Returns how many drafts were added.
 */
/** Title and artist as they appear on Spotify (falls back to what the campaign says). */
export async function trackNames(c: Pick<Campaign, "name" | "artistName" | "spotifyTrackUrl">): Promise<{ title: string; artist: string }> {
  const id = spotifyTrackId(c.spotifyTrackUrl);
  const t = id && spotifyConfigured() ? await trackInfo(id).catch(() => null) : null;
  return { title: t?.name || c.name, artist: t?.artists || c.artistName };
}

/** Unsent drafts written with the account/campaign names get the Spotify title and artist (manual edits kept). */
export async function refreshDraftNames(c: Campaign): Promise<number> {
  const drafts = await db
    .select({ id: curatorPitches.id, subject: curatorPitches.subject, body: curatorPitches.body })
    .from(curatorPitches)
    .where(and(eq(curatorPitches.campaignId, c.id), inArray(curatorPitches.status, ["draft", "failed"])));
  if (drafts.length === 0) return 0;
  const to = await trackNames(c);
  let changed = 0;
  for (const d of drafts) {
    const next = renamePitch(d, { title: c.name, artist: c.artistName }, to);
    if (!next) continue;
    await db.update(curatorPitches).set(next).where(and(eq(curatorPitches.id, d.id), inArray(curatorPitches.status, ["draft", "failed"])));
    changed++;
  }
  return changed;
}

export async function prepareCampaignPitches(c: Campaign): Promise<{ added: number; reason?: string }> {
  const trackId = spotifyTrackId(c.spotifyTrackUrl);
  if (!trackId) return { added: 0, reason: "The campaign has no valid Spotify track link." };

  const [all, already] = await Promise.all([
    db.select().from(curators).where(eq(curators.optedOut, false)),
    db.select({ curatorId: curatorPitches.curatorId }).from(curatorPitches).where(eq(curatorPitches.trackId, trackId)),
  ]);
  const done = new Set(already.map((r) => r.curatorId));
  const fresh = all.filter((cur) => !done.has(cur.id) && curatorMatches(cur, c));
  if (fresh.length === 0) return { added: 0 };
  const names = await trackNames(c);
  const style = themeTerms(`${c.name} ${c.audienceDescription} ${c.goals}`).filter((t) => t.toLowerCase() !== c.genre.toLowerCase()).slice(0, 2);
  const today = new Date().toISOString().slice(0, 10);
  const releaseDate = c.releaseDate && c.releaseDate > today ? c.releaseDate : null;

  const rows = fresh.map((cur) => {
    const { subject, body } = defaultPitch({
      curatorName: cur.name,
      playlistName: cur.playlistName,
      trackTitle: names.title,
      artistName: names.artist,
      genre: c.genre,
      spotifyTrackUrl: c.spotifyTrackUrl,
      style,
      releaseDate,
    });
    return { campaignId: c.id, curatorId: cur.id, trackId, subject, body };
  });
  const inserted = await db.insert(curatorPitches).values(rows).onConflictDoNothing().returning({ id: curatorPitches.id });
  return { added: inserted.length };
}

export type SendStep =
  | { state: "sent"; to: string; playlist: string; waitSeconds: number; sentToday: number; remaining: number }
  | { state: "failed"; to: string; playlist: string; error: string; waitSeconds: number; sentToday: number; remaining: number }
  | { state: "wait"; waitSeconds: number; sentToday: number; remaining: number }
  | { state: "limit"; sentToday: number; remaining: number }
  | { state: "done"; sentToday: number };

/**
 * Sends the next selected draft pitch of a campaign, if the safety limits allow:
 * at most PITCH_DAILY_LIMIT in any 24 hours and PITCH_INTERVAL_SECONDS between
 * two sends (across ALL campaigns and admins: an advisory lock serialises this).
 * The browser calls this repeatedly while the "Send all" page stays open.
 */
export async function sendNextPitch(campaignId: string, staffId: string): Promise<SendStep> {
  const { daily, intervalSeconds } = pitchLimits();

  const claim = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${SEND_LOCK_KEY})`);

    const queue = await tx
      .select({ id: curatorPitches.id })
      .from(curatorPitches)
      .innerJoin(curators, eq(curators.id, curatorPitches.curatorId))
      .where(and(eq(curatorPitches.campaignId, campaignId), eq(curatorPitches.status, "draft"), eq(curatorPitches.selected, true), eq(curators.optedOut, false)));
    const remaining = queue.length;

    const [stats] = await tx
      .select({ n: count(), last: sql<string | null>`max(${curatorPitches.sentAt})` })
      .from(curatorPitches)
      .where(and(isNotNull(curatorPitches.sentAt), gte(curatorPitches.sentAt, dayAgo())));
    const sentToday = stats?.n ?? 0;
    if (remaining === 0) return { kind: "done" as const, sentToday };
    if (sentToday >= daily) return { kind: "limit" as const, sentToday, remaining };

    const last = stats?.last ? new Date(stats.last).getTime() : 0;
    const wait = Math.ceil((last + intervalSeconds * 1000 - Date.now()) / 1000);
    if (wait > 0) return { kind: "wait" as const, waitSeconds: wait, sentToday, remaining };

    // Reserve the slot: mark as "sending" with sentAt now, inside the lock.
    const [row] = await tx
      .update(curatorPitches)
      .set({ status: "sending", sentAt: new Date(), sentBy: staffId, error: null })
      .where(eq(curatorPitches.id, queue[0].id))
      .returning();
    return { kind: "send" as const, row, sentToday: sentToday + 1, remaining: remaining - 1 };
  });

  if (claim.kind === "done") return { state: "done", sentToday: claim.sentToday };
  if (claim.kind === "limit") return { state: "limit", sentToday: claim.sentToday, remaining: claim.remaining };
  if (claim.kind === "wait") return { state: "wait", waitSeconds: claim.waitSeconds, sentToday: claim.sentToday, remaining: claim.remaining };

  const [cur] = await db.select().from(curators).where(eq(curators.id, claim.row.curatorId));
  const { text, html } = renderPitch(claim.row.body);
  const result = await deliverEmail({
    to: cur.email,
    template: "curatorPitch",
    subject: claim.row.subject,
    text,
    html,
    replyTo: env().EMAIL_REPLY_TO,
    // Lets mail apps show an "unsubscribe" button; it opens a "stop" reply to our inbox.
    ...(env().EMAIL_REPLY_TO
      ? { headers: { "List-Unsubscribe": `<mailto:${env().EMAIL_REPLY_TO}?subject=stop>` } }
      : {}),
  });
  const ok = result.status !== "failed";
  await db
    .update(curatorPitches)
    .set(ok ? { status: "sent", outboxId: result.outboxId } : { status: "failed", outboxId: result.outboxId, error: result.error ?? "Unknown error" })
    .where(eq(curatorPitches.id, claim.row.id));

  const base = { to: cur.email, playlist: cur.playlistName, waitSeconds: intervalSeconds, sentToday: claim.sentToday, remaining: claim.remaining };
  return ok ? { state: "sent", ...base } : { state: "failed", error: result.error ?? "Unknown error", ...base };
}

/** Pitches for a campaign that are prepared, sending or sent (not removed/skipped/failed, not bounced). */
export async function pitchCount(campaignId: string): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(curatorPitches)
    .leftJoin(emailOutbox, eq(emailOutbox.id, curatorPitches.outboxId))
    .where(and(
      eq(curatorPitches.campaignId, campaignId),
      inArray(curatorPitches.status, ["draft", "sending", "sent"]),
      sql`${emailOutbox.deliveryStatus} is distinct from 'bounced'`,
    ));
  return r?.n ?? 0;
}

/** Curators actually contacted for a campaign, for the artist's own view: no email addresses. */
export async function getContactedCurators(campaignId: string) {
  return db
    .select({ id: curatorPitches.id, playlistName: curators.playlistName, playlistUrl: curators.playlistUrl, followers: curators.followers, sentAt: curatorPitches.sentAt, outcome: curatorPitches.outcome, delivery: emailOutbox.deliveryStatus })
    .from(curatorPitches)
    .innerJoin(curators, eq(curators.id, curatorPitches.curatorId))
    .leftJoin(emailOutbox, eq(emailOutbox.id, curatorPitches.outboxId))
    .where(and(eq(curatorPitches.campaignId, campaignId), eq(curatorPitches.status, "sent")))
    .orderBy(asc(curatorPitches.sentAt));
}

export async function getCampaignForPitching(id: string) {
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, id));
  return c ?? null;
}
