import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, orders, payments, users, type Order } from "@/db/schema";
import { appUrl, sendEmail, staffInbox } from "@/lib/email";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { shortCode } from "@/lib/ids";
import { stripe } from "./stripe";
import { stripeTaxStatus } from "./tax";

export const paymentProvider = () => env().PAYMENT_PROVIDER;
export const isTestMode = () => {
  const { PAYMENT_PROVIDER, STRIPE_SECRET_KEY } = env();
  return PAYMENT_PROVIDER === "test" || !STRIPE_SECRET_KEY?.includes("_live_");
};

/** Creates a payment for a pending order and returns the URL to send the customer to. */
export async function startCheckout(order: Order, customerEmail: string): Promise<string> {
  if (order.status !== "pending" && order.status !== "failed" && order.status !== "cancelled") {
    throw new Error("This order can no longer be paid.");
  }
  if (order.status !== "pending") {
    await db.update(orders).set({ status: "pending" }).where(eq(orders.id, order.id));
  }

  if (paymentProvider() === "test") {
    const [p] = await db
      .insert(payments)
      .values({ orderId: order.id, provider: "test", providerRef: `test_${shortCode(14)}`, amountCents: order.amountCents })
      .returning();
    return `/checkout/test/${p.id}`;
  }

  // Only ask Stripe to add VAT once Stripe Tax is fully set up; otherwise checkout would fail.
  const automaticTax = (await stripeTaxStatus()).state === "active";
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    // Prices on the site include VAT; Stripe Tax works out the VAT part per country.
    ...(automaticTax ? { automatic_tax: { enabled: true }, tax_id_collection: { enabled: true }, billing_address_collection: "required" as const } : {}),
    customer_email: customerEmail,
    client_reference_id: order.id,
    metadata: { orderId: order.id, orderReference: order.reference },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: order.currency.toLowerCase(),
          unit_amount: order.amountCents,
          ...(automaticTax ? { tax_behavior: "inclusive" as const } : {}),
          product_data: {
            name: `TrackBoost ${order.packageName} package`,
            description: "Service fee. Advertising spend is billed separately unless included.",
          },
        },
      },
    ],
    success_url: appUrl(`/dashboard/orders?paid=${order.reference}`),
    cancel_url: appUrl(`/dashboard/orders?cancelled=${order.reference}`),
  });
  await db.insert(payments).values({
    orderId: order.id,
    provider: "stripe",
    providerRef: session.id,
    amountCents: order.amountCents,
    livemode: session.livemode,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

/**
 * Marks a payment as succeeded after SERVER-SIDE verification (Stripe webhook
 * or the test provider). Idempotent: calling it twice changes nothing.
 */
export async function markPaymentSucceeded(paymentId: string, opts: { amountCents: number; paymentIntent?: string | null }) {
  const result = await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!payment) throw new Error("Payment not found");
    if (payment.status === "succeeded") return null;
    if (opts.amountCents !== payment.amountCents) throw new Error("Paid amount does not match the order amount");
    await tx
      .update(payments)
      .set({ status: "succeeded", providerPaymentIntent: opts.paymentIntent ?? null })
      .where(eq(payments.id, paymentId));
    const [order] = await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(orders.id, payment.orderId))
      .returning();
    return { order, provider: payment.provider };
  });
  if (result?.order.userId) {
    const { userEmail } = await orderOwnerEmail(result.order.id);
    const [c] = result.order.campaignId ? await db.select().from(campaigns).where(eq(campaigns.id, result.order.campaignId)) : [];
    if (userEmail) {
      await sendEmail(userEmail, "paymentConfirmed", {
        reference: result.order.reference,
        amount: money(result.order.amountCents, result.order.currency),
        packageName: result.order.packageName,
        url: appUrl("/dashboard/orders"),
        testMode: result.provider === "test" || isTestMode(),
        campaign: c?.name,
      });
    }
    // Tell the team a paid campaign is waiting for review.
    const inbox = staffInbox();
    if (inbox && c) {
      await sendEmail(inbox, "staffNewPayment", {
        campaign: c.name,
        reference: c.reference,
        artist: c.artistName,
        amount: money(result.order.amountCents, result.order.currency) + (result.provider === "test" || isTestMode() ? " (test mode)" : ""),
        url: appUrl(`/admin/campaigns/${c.id}`),
      });
    }
  }
  return result;
}

export async function markPaymentStatus(paymentId: string, status: "failed" | "cancelled") {
  await db.transaction(async (tx) => {
    const [p] = await tx
      .update(payments)
      .set({ status })
      .where(and(eq(payments.id, paymentId), eq(payments.status, "pending")))
      .returning();
    if (p) {
      await tx
        .update(orders)
        .set({ status })
        .where(and(eq(orders.id, p.orderId), eq(orders.status, "pending")));
    }
  });
}

/** Records a (partial) refund on a payment and its order. */
export async function recordRefund(paymentId: string, refundedCents: number) {
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!p) return;
    const amount = Math.min(refundedCents, p.amountCents);
    const status = amount >= p.amountCents ? "refunded" : "partially_refunded";
    await tx.update(payments).set({ status, refundedCents: amount }).where(eq(payments.id, p.id));
    await tx.update(orders).set({ status }).where(eq(orders.id, p.orderId));
  });
}

/** Admin action: refund the successful payment of an order (full amount). */
export async function refundOrder(orderId: string) {
  const [p] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "succeeded")))
    .limit(1);
  if (!p) throw new Error("This order has no successful payment to refund.");
  if (p.provider === "stripe") {
    if (!p.providerPaymentIntent) throw new Error("Stripe payment intent unknown; refund it in the Stripe dashboard.");
    // Stripe confirms with a charge.refunded webhook; we record it now as well (idempotent).
    await stripe().refunds.create({ payment_intent: p.providerPaymentIntent });
  }
  await recordRefund(p.id, p.amountCents);
}

async function orderOwnerEmail(orderId: string) {
  const [row] = await db
    .select({ userEmail: users.email })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(eq(orders.id, orderId));
  return { userEmail: row?.userEmail ?? null };
}
