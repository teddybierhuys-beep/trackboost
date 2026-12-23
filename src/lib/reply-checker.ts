import "server-only";
import { and, desc, eq, isNull, lte, sql } from "drizzle-orm";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { db } from "@/db";
import { curatorPitches, curators } from "@/db/schema";
import { env } from "@/lib/env";
import { isOptOut, mentionsAdded, replyText, snippet } from "@/lib/mail-tracking";

const LOCK_KEY = 74_201_919;

export function replyCheckConfigured(): boolean {
  const e = env();
  return Boolean(e.IMAP_PASSWORD && (e.IMAP_USER || e.EMAIL_REPLY_TO));
}

/** Saves one incoming email if it comes from a curator: a reply to their latest pitch, or an opt-out. */
export async function applyIncoming(msg: { from: string; date: Date; subject: string; text: string }): Promise<"reply" | "optout" | null> {
  const from = msg.from.trim().toLowerCase();
  const [cur] = await db.select().from(curators).where(eq(curators.email, from));
  if (!cur) return null;
  const reply = replyText(msg.text);

  if (isOptOut(msg.subject, reply)) {
    if (!cur.optedOut) {
      await db.update(curators).set({ optedOut: true, optedOutAt: new Date() }).where(eq(curators.id, cur.id));
      await db.update(curatorPitches).set({ status: "skipped", error: "Curator opted out (replied “stop”)" })
        .where(and(eq(curatorPitches.curatorId, cur.id), eq(curatorPitches.status, "draft")));
      return "optout";
    }
    return null;
  }

  // The most recent pitch sent to this curator before the reply arrived, not yet linked to a reply.
  const [pitch] = await db
    .select({ id: curatorPitches.id, outcome: curatorPitches.outcome })
    .from(curatorPitches)
    .where(and(eq(curatorPitches.curatorId, cur.id), eq(curatorPitches.status, "sent"), isNull(curatorPitches.replyAt), lte(curatorPitches.sentAt, msg.date)))
    .orderBy(desc(curatorPitches.sentAt))
    .limit(1);
  if (!pitch) return null;
  await db.update(curatorPitches).set({
    replyAt: msg.date,
    replySnippet: snippet(reply || msg.subject),
    replyMentionsAdded: mentionsAdded(reply),
    outcome: pitch.outcome ?? "replied",
  }).where(eq(curatorPitches.id, pitch.id));
  return "reply";
}

/**
 * Reads the reply mailbox (read-only: nothing is marked as read, moved or deleted) and links
 * curator replies to their pitch. Runs in the background; one instance at a time.
 */
export async function checkReplies(days = 7): Promise<void> {
  if (!replyCheckConfigured()) return;
  const e = env();
  await db.transaction(async (tx) => {
    const [{ locked }] = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${LOCK_KEY}) as locked`);
    if (!locked) return;
    const client = new ImapFlow({
      host: e.IMAP_HOST, port: e.IMAP_PORT, secure: true, logger: false,
      auth: { user: (e.IMAP_USER || e.EMAIL_REPLY_TO)!, pass: e.IMAP_PASSWORD! },
    });
    let checked = 0, replies = 0, optouts = 0;
    try {
      await client.connect();
      await client.mailboxOpen("INBOX", { readOnly: true });
      const uids = (await client.search({ since: new Date(Date.now() - days * 86_400_000) }, { uid: true })) || [];
      for (const uid of uids.slice(-300)) {
        const m = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true });
        if (!m || !m.source) continue;
        checked++;
        const parsed = await simpleParser(m.source);
        const from = parsed.from?.value?.[0]?.address;
        if (!from) continue;
        const r = await applyIncoming({ from, date: parsed.date ?? new Date(), subject: parsed.subject ?? "", text: parsed.text ?? "" });
        if (r === "reply") replies++;
        if (r === "optout") optouts++;
      }
      console.info(`[replies] checked ${checked} email(s): ${replies} new curator repl${replies === 1 ? "y" : "ies"}, ${optouts} opt-out(s)`);
    } catch (err) {
      console.error("[replies] mailbox check failed:", err instanceof Error ? err.message : err);
    } finally {
      await client.logout().catch(() => {});
    }
  });
}
