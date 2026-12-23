import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { curatorPitches, curators, emailOutbox } from "@/db/schema";
import { env } from "@/lib/env";
import { deliveryFromEvent, nextDelivery, verifySvixSignature } from "@/lib/mail-tracking";

/**
 * Resend webhook: delivery events for emails we sent (delivered, delayed, bounced, spam complaint).
 * Configure in Resend → Webhooks with endpoint https://<your-domain>/api/webhooks/resend and the
 * events email.delivered, email.delivery_delayed, email.bounced, email.complained.
 * The signature proves the event comes from Resend; unknown emails are ignored.
 */
export async function POST(req: Request) {
  const secret = env().RESEND_WEBHOOK_SECRET;
  if (!secret) return new Response("Resend webhook secret not configured", { status: 503 });
  const body = await req.text();
  const ok = verifySvixSignature(body, {
    id: req.headers.get("svix-id"),
    timestamp: req.headers.get("svix-timestamp"),
    signature: req.headers.get("svix-signature"),
  }, secret);
  if (!ok) return new Response("Invalid signature", { status: 400 });

  let event: { type?: string; created_at?: string; data?: { email_id?: string } };
  try { event = JSON.parse(body); } catch { return new Response("Invalid JSON", { status: 400 }); }
  const status = deliveryFromEvent(event.type ?? "");
  const emailId = event.data?.email_id;
  if (!status || !emailId) return Response.json({ received: true, ignored: true });

  const [row] = await db.select({ id: emailOutbox.id, deliveryStatus: emailOutbox.deliveryStatus }).from(emailOutbox).where(eq(emailOutbox.providerId, emailId));
  if (!row) return Response.json({ received: true, unknown: true });
  const next = nextDelivery(row.deliveryStatus, status);
  if (next) {
    const at = event.created_at ? new Date(event.created_at) : new Date();
    await db.update(emailOutbox).set({ deliveryStatus: next, deliveryAt: Number.isNaN(at.getTime()) ? new Date() : at }).where(eq(emailOutbox.id, row.id));
    // A spam complaint means: never email this curator again.
    if (next === "complained") {
      const [pitch] = await db.select({ curatorId: curatorPitches.curatorId }).from(curatorPitches).where(eq(curatorPitches.outboxId, row.id));
      if (pitch) {
        await db.update(curators).set({ optedOut: true, optedOutAt: new Date() }).where(and(eq(curators.id, pitch.curatorId), eq(curators.optedOut, false)));
        await db.update(curatorPitches).set({ status: "skipped", error: "Curator marked our email as spam" })
          .where(and(eq(curatorPitches.curatorId, pitch.curatorId), inArray(curatorPitches.status, ["draft"])));
      }
    }
  }
  return Response.json({ received: true });
}
