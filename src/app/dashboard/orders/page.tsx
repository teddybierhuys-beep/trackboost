import { and, desc, eq } from "drizzle-orm";
import { Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { payOrder } from "@/actions/campaigns";
import { db } from "@/db";
import { campaigns, orders, payments } from "@/db/schema";
import { OrderBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { dateTime, money } from "@/lib/format";

export const metadata: Metadata = { title: "Orders & payments" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ paid?: string; cancelled?: string; failed?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const rows = await db
    .select({ o: orders, campaignName: campaigns.name, campaignId: campaigns.id })
    .from(orders)
    .leftJoin(campaigns, eq(campaigns.id, orders.campaignId))
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));
  const pays = rows.length
    ? await db.select().from(payments).innerJoin(orders, and(eq(orders.id, payments.orderId), eq(orders.userId, user.id))).orderBy(desc(payments.createdAt))
    : [];
  const lastProvider = (orderId: string) => pays.find((p) => p.payments.orderId === orderId)?.payments;
  const paidTotal = rows.filter(({ o }) => ["paid", "partially_refunded"].includes(o.status)).reduce((t, { o }) => t + o.amountCents, 0);
  const refundedTotal = pays.reduce((t, p) => t + p.payments.refundedCents, 0);

  return (
    <>
      <PageHeader title="Orders & payments" description="Your service-fee payments and their status. Card details are handled by our payment provider and never stored by TrackBoost." />
      {sp.paid && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Thank you! Payment for order {sp.paid} is being confirmed. The status updates as soon as the payment provider confirms it.</p>}
      {(sp.cancelled || sp.failed) && <p role="status" className="mb-6 rounded-lg border border-warning/25 bg-warning/10 px-4 py-3 text-sm text-warning">The payment for order {sp.cancelled ?? sp.failed} was not completed. You can try again below.</p>}
      {rows.length === 0 ? (
        <EmptyState icon={<Receipt className="h-5 w-5" />} title="No orders yet" text="When you submit a campaign, its order and payment status appear here." />
      ) : (
        <>
        <p className="mb-4 text-sm text-fg-muted">
          Paid in total: <span className="font-medium tabular-nums text-fg">{money(paidTotal)}</span>
          {refundedTotal > 0 && <> · Refunded: <span className="tabular-nums text-fg">{money(refundedTotal)}</span></>}
          <span className="text-fg-subtle"> · Service fees only. Advertising budgets are agreed and reported separately.</span>
        </p>
        <p className="-mt-2 mb-4 text-[13px] text-fg-subtle">Question about a payment? <a href="/contact?subject=Question%20about%20a%20payment" className="text-fg-muted underline underline-offset-2 hover:text-fg">Contact us</a> and mention the order number.</p>
        <Section className="[&>div]:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">Your orders and payments</caption>
              <thead className="text-[12px] text-fg-subtle">
                <tr className="border-b border-white/[0.06]">{["Order", "Campaign", "Date", "Amount", "Payment", "Refund", ""].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map(({ o, campaignName, campaignId }) => {
                  const p = lastProvider(o.id);
                  return (
                    <tr key={o.id}>
                      <td className="px-5 py-3.5"><span className="font-mono text-xs text-fg">{o.reference}</span><span className="block text-[11px] text-fg-subtle">{o.packageName}{p?.provider === "test" ? " · test mode" : ""}</span></td>
                      <td className="px-5 py-3.5">{campaignId ? <Link href={`/dashboard/campaigns/${campaignId}`} className="text-fg hover:text-violet-400">{campaignName}</Link> : <span className="text-fg-subtle">—</span>}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-fg-muted">{dateTime(o.createdAt)}</td>
                      <td className="px-5 py-3.5 tabular-nums text-fg">{money(o.amountCents, o.currency)}</td>
                      <td className="px-5 py-3.5"><OrderBadge status={o.status} /></td>
                      <td className="px-5 py-3.5 text-fg-muted tabular-nums">{p && p.refundedCents > 0 ? money(p.refundedCents) : "—"}</td>
                      <td className="px-5 py-3.5 text-right">
                        {["pending", "failed", "cancelled"].includes(o.status) && (
                          <form action={payOrder}><input type="hidden" name="orderId" value={o.id} /><Button size="sm">Complete payment</Button></form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
        </>
      )}
    </>
  );
}
