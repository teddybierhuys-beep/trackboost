import { and, eq } from "drizzle-orm";
import { FlaskConical, Lock } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { completeTestPayment } from "@/actions/checkout";
import { db } from "@/db";
import { campaigns, orders, payments } from "@/db/schema";
import { SubmitButton } from "@/components/ui/form";
import { Logo } from "@/components/ui/logo";
import { requireUser } from "@/lib/auth/guards";
import { money } from "@/lib/format";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Test checkout", robots: { index: false } };

export default async function TestCheckoutPage({ params }: { params: Promise<{ paymentId: string }> }) {
  if (paymentProvider() !== "test") notFound();
  const user = await requireUser();
  const { paymentId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) notFound();
  const [row] = await db
    .select({ p: payments, o: orders, campaignName: campaigns.name })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .leftJoin(campaigns, eq(campaigns.id, orders.campaignId))
    .where(and(eq(payments.id, paymentId), eq(orders.userId, user.id)));
  if (!row) notFound();
  if (row.p.status !== "pending") redirect("/dashboard/orders");

  return (
    <div className="flex min-h-dvh flex-col items-center px-5 py-10">
      <Logo />
      <div className="mt-10 w-full max-w-md">
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-[13px] leading-5 text-warning">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
          <p><strong>TEST MODE.</strong> This is TrackBoost&apos;s built-in test checkout. No card is needed and no real money is charged. Connect Stripe test keys to use Stripe&apos;s checkout instead.</p>
        </div>
        <div className="card p-7">
          <div className="text-[13px] text-fg-muted">Order {row.o.reference}</div>
          <h1 className="mt-1 text-xl font-semibold text-fg">{row.o.packageName} package</h1>
          {row.campaignName && <p className="mt-1 text-sm text-fg-muted">Campaign: {row.campaignName}</p>}
          <div className="mt-6 flex items-baseline justify-between border-y border-white/[0.06] py-4">
            <span className="text-sm text-fg-muted">Service fee</span>
            <span className="text-2xl font-semibold tabular-nums text-fg">{money(row.o.amountCents, row.o.currency)}</span>
          </div>
          <p className="mt-3 text-xs text-fg-subtle">Advertising spend is not part of this payment unless your package includes it.</p>
          <form action={completeTestPayment} className="mt-6 space-y-2.5">
            <input type="hidden" name="paymentId" value={row.p.id} />
            <SubmitButton name="outcome" value="success" className="w-full" size="lg" pendingLabel="Processing…"><Lock className="h-4 w-4" /> Pay {money(row.o.amountCents, row.o.currency)} (test)</SubmitButton>
            <div className="grid grid-cols-2 gap-2.5">
              <SubmitButton name="outcome" value="fail" variant="secondary" size="sm">Simulate failure</SubmitButton>
              <SubmitButton name="outcome" value="cancel" variant="ghost" size="sm">Cancel</SubmitButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
