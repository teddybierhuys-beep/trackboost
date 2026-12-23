import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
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
import { stripeTaxStatus } from "@/lib/payments/tax";

export const metadata: Metadata = { title: "Orders & refunds" };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ refunded?: string; error?: string; status?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tax = await stripeTaxStatus();
  const STATUSES = ["pending", "paid", "refunded", "partially_refunded", "failed", "cancelled"] as const;
  const status = STATUSES.find((s) => s === sp.status);
  const q = sp.q?.trim().slice(0, 100);
  const filters: SQL[] = [];
  if (status) filters.push(eq(orders.status, status));
  if (q) filters.push(or(ilike(orders.reference, `%${q}%`), ilike(users.email, `%${q}%`), ilike(campaigns.name, `%${q}%`))!);
  const rows = await db
    .select({ o: orders, email: users.email, campaignName: campaigns.name })
    .from(orders)
    .leftJoin(users, eq(users.id, orders.userId))
    .leftJoin(campaigns, eq(campaigns.id, orders.campaignId))
    .where(and(...filters))
    .orderBy(desc(orders.createdAt))
    .limit(300);
  const shownPaid = rows.filter(({ o }) => ["paid", "partially_refunded"].includes(o.status)).reduce((t, { o }) => t + o.amountCents, 0);
  const pays = await db.select().from(payments).orderBy(desc(payments.createdAt));
  return (
    <>
      <PageHeader
        title="Orders & refunds"
        description={<>Payment provider: <Badge tone={paymentProvider() === "test" ? "warning" : "violet"}>{paymentProvider() === "test" ? "Built-in test checkout" : "Stripe"}</Badge>{paymentProvider() === "stripe" && <> · VAT: <Badge tone={tax.state === "active" ? "success" : tax.state === "off" ? "neutral" : "warning"}>{tax.state === "active" ? "calculated by Stripe Tax" : tax.state === "off" ? "off" : tax.state === "pending" ? `Stripe Tax not ready${tax.missing.length ? ` (missing: ${tax.missing.join(", ")})` : ""}` : "status unknown"}</Badge></>}</>}
        actions={rows.length > 0 && <a href="/admin/orders/export" className={buttonClass("secondary", "sm")}><Download className="h-4 w-4" /> Export CSV</a>}
      />
      {sp.refunded && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Refund recorded.</p>}
      {sp.error && <p role="alert" className="mb-6 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">{sp.error}</p>}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[["All", ""], ["Paid", "paid"], ["Pending", "pending"], ["Refunded", "refunded"], ["Failed", "failed"]].map(([label, s]) => (
          <Link key={label} href={`/admin/orders${s ? `?status=${s}` : ""}`} aria-current={(status ?? "") === s ? "page" : undefined} className={"rounded-lg px-3 py-1.5 text-[13px] " + ((status ?? "") === s ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg")}>{label}</Link>
        ))}
        <form action="/admin/orders" className="ml-auto">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="order-search" className="sr-only">Search orders</label>
          <input id="order-search" name="q" defaultValue={q} placeholder="Order, email or campaign" className="h-8 w-60 max-w-full rounded-lg border border-white/10 bg-ink-900 px-3 text-[13px] text-fg placeholder:text-fg-subtle focus:border-violet-500 focus:outline-none" />
        </form>
      </div>
      {rows.length > 0 && <p className="mb-4 text-sm text-fg-muted">{rows.length} order{rows.length === 1 ? "" : "s"} shown · paid: <span className="tabular-nums text-fg">{money(shownPaid)}</span> <span className="text-fg-subtle">(before refunds)</span></p>}
      {rows.length === 0 ? <EmptyState title={status || q ? "No matching orders" : "No orders yet"} text={status || q ? "Try another filter or search." : "Orders are created when artists submit campaigns."} /> : (
        <Section className="[&>div]:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <caption className="sr-only">All orders</caption>
              <thead className="text-[12px] text-fg-subtle"><tr className="border-b border-white/[0.06]">{["Order", "Customer", "Campaign", "Date", "Amount", "Status", "Provider", ""].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map(({ o, email, campaignName }) => {
                  const p = pays.find((x) => x.orderId === o.id);
                  return (
                    <tr key={o.id}>
                      <td className="px-5 py-3 font-mono text-xs text-fg">{o.reference}<span className="block font-sans text-[11px] text-fg-subtle">{o.packageName}</span></td>
                      <td className="px-5 py-3 text-fg-muted">{email && o.userId ? <Link href={`/admin/artists/${o.userId}`} className="hover:text-fg">{email}</Link> : <span className="text-fg-subtle">Deleted account</span>}</td>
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
