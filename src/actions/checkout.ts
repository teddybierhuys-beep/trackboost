"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { assertUser } from "@/lib/auth/guards";
import { markPaymentStatus, markPaymentSucceeded, paymentProvider } from "@/lib/payments";

/**
 * Built-in TEST MODE checkout. Only works while PAYMENT_PROVIDER=test, and
 * only for the signed-in owner of the order. No money moves.
 */
export async function completeTestPayment(form: FormData) {
  if (paymentProvider() !== "test") throw new Error("The test checkout is disabled.");
  const user = await assertUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const outcome = String(form.get("outcome") ?? "");

  const [row] = await db
    .select({ p: payments, o: orders })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(and(eq(payments.id, paymentId), eq(payments.provider, "test"), eq(orders.userId, user.id)));
  if (!row) throw new Error("Payment not found");

  if (outcome === "success") {
    // Server decides the amount; nothing from the browser is trusted.
    await markPaymentSucceeded(row.p.id, { amountCents: row.p.amountCents });
    redirect(`/dashboard/orders?paid=${row.o.reference}`);
  }
  await markPaymentStatus(row.p.id, outcome === "fail" ? "failed" : "cancelled");
  redirect(`/dashboard/orders?${outcome === "fail" ? "failed" : "cancelled"}=${row.o.reference}`);
}
