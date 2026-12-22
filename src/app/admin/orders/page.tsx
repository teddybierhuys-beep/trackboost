import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { refundOrderAction } from "@/actions/admin";
import { db } from "@/db";
import { campaigns, orders, payments, users } from "@/db/schema";
import { Download } from "lucide-react";
import { Badge, OrderBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { dateTime, money } from "@/lib/format";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Orders & refunds" };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ refunded?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await db
    .select({ o: orders, email: users.email, campaignName: campaigns.name })
    .from(orders)
    .leftJoin(users, eq(users.id, orders.userId))
    .leftJoin(campaigns, eq(campaigns.id, orders.campaignId))
    .orderBy(desc(orders.createdAt))
    .limit(300);
  const pays = await db.select().from(payments).orderBy(desc(payments.createdAt));
  return (
    <>
      <PageHeader
        title="Orders & refunds"
        description={<>Payment provider: <Badge tone={paymentProvider() === "test" ? "warning" : "violet"}>{paymentProvider() === "test" ? "Built-in test checkout" : "Stripe"}</Badge></>}
        actions={rows.length > 0 && <a href="/admin/orders/export" className={buttonClass("secondary", "sm")}><Download className="h-4 w-4" /> Export CSV</a>}
      />
      {sp.refunded && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Refund recorded.</p>}
      {sp.error && <p role="alert" className="mb-6 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">{sp.error}</p>}
      {rows.length === 0 ? <EmptyState title="No orders yet" text="Orders are created when artists submit campaigns." /> : (
        <Section className="[&>div]:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-[12px] text-fg-subtle"><tr className="border-b border-white/[0.06]">{["Order", "Customer", "Campaign", "Date", "Amount", "Status", "Provider", ""].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map(({ o, email, campaignName }) => {
                  const p = pays.find((x) => x.orderId === o.id);
                  return (
                    <tr key={o.id}>
                      <td className="px-5 py-3 font-mono text-xs text-fg">{o.reference}<span className="block font-sans text-[11px] text-fg-subtle">{o.packageName}</span></td>
                      <td className="px-5 py-3 text-fg-muted">{email ?? <span className="text-fg-subtle">Deleted account</span>}</td>
                      <td className="px-5 py-3">{o.campaignId ? <Link className="text-fg hover:text-violet-400" href={`/admin/campaigns/${o.campaignId}`}>{campaignName}</Link> : "—"}</td>
                      <td className="px-5 py-3 whitespace-nowrap text-fg-muted">{dateTime(o.createdAt)}</td>
                      <td className="px-5 py-3 tabular-nums text-fg">{money(o.amountCents, o.currency)}{p && p.refundedCents > 0 && <span className="block text-[11px] text-fg-subtle">refunded {money(p.refundedCents)}</span>}</td>
                      <td className="px-5 py-3"><OrderBadge status={o.status} /></td>
                      <td className="px-5 py-3 text-xs text-fg-muted">{p ? `${p.provider}${p.livemode ? " (live)" : ""}` : "—"}</td>
                      <td className="px-5 py-3 text-right">{o.status === "paid" && <form action={refundOrderAction}><input type="hidden" name="orderId" value={o.id} /><ConfirmButton label="Refund" confirmLabel="Confirm refund" /></form>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}
