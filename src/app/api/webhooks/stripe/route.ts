import { and, eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { paymentEvents, payments } from "@/db/schema";
import { env } from "@/lib/env";
import { markPaymentStatus, markPaymentSucceeded, recordRefund } from "@/lib/payments";
import { stripe } from "@/lib/payments/stripe";

/**
 * Stripe webhook. This is the ONLY way a Stripe payment is marked as paid:
 * the signature proves the event comes from Stripe, and the amount is checked
 * against our own order. Configure the endpoint in Stripe as
 *   https://<your-domain>/api/webhooks/stripe
 * with events: checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed, checkout.session.expired, charge.refunded
 */
export async function POST(req: Request) {
  const secret = env().STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Stripe webhook secret not configured", { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  // Idempotency: each event is applied once.
  const inserted = await db.insert(paymentEvents).values({ id: event.id, provider: "stripe", type: event.type }).onConflictDoNothing().returning();
  if (inserted.length === 0) return Response.json({ received: true, duplicate: true });

  try {
    await handle(event);
  } catch (err) {
    // Let Stripe retry: remove the idempotency marker.
    await db.delete(paymentEvents).where(eq(paymentEvents.id, event.id));
    console.error("[stripe webhook]", err);
    return new Response("Webhook handler failed", { status: 500 });
  }
  return Response.json({ received: true });
}

async function paymentForSession(sessionId: string) {
  const [p] = await db.select().from(payments).where(and(eq(payments.provider, "stripe"), eq(payments.providerRef, sessionId)));
  return p;
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status !== "paid") return; // async methods confirm later
      const p = await paymentForSession(s.id);
      if (!p) return;
      const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
      await markPaymentSucceeded(p.id, { amountCents: s.amount_total ?? -1, paymentIntent: pi });
      return;
    }
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const s = event.data.object as Stripe.Checkout.Session;
      const p = await paymentForSession(s.id);
      if (p) await markPaymentStatus(p.id, event.type === "checkout.session.expired" ? "cancelled" : "failed");
      return;
    }
    case "charge.refunded": {
      const c = event.data.object as Stripe.Charge;
      const pi = typeof c.payment_intent === "string" ? c.payment_intent : c.payment_intent?.id;
      if (!pi) return;
      const [p] = await db.select().from(payments).where(eq(payments.providerPaymentIntent, pi));
      if (p) await recordRefund(p.id, c.amount_refunded);
      return;
    }
  }
}
