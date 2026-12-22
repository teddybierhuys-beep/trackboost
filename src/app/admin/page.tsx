import { and, count, desc, eq, gte, inArray, sql, sum } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { artistProfiles, campaigns, contactMessages, emailOutbox, orders, payments, users } from "@/db/schema";
import { MetricChart } from "@/components/metric-chart";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { PageHeader, Section, Stat } from "@/components/ui/page";
import { isAdmin, requireStaff } from "@/lib/auth/guards";
import { ACTIVE_STATUSES } from "@/lib/constants";
import { money, relative } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverview() {
  const user = await requireStaff();
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - 5, 1);
  since.setUTCHours(0, 0, 0, 0);

  const [[customers], [allCampaigns], [active], [completed], [revenue], [refunds], [newMessages], recentUsers, toReview, monthly, [awaitingPayment], [failedMails]] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.role, "artist")),
    db.select({ n: count() }).from(campaigns).where(sql`${campaigns.status} <> 'draft'`),
    db.select({ n: count() }).from(campaigns).where(inArray(campaigns.status, [...ACTIVE_STATUSES])),
    db.select({ n: count() }).from(campaigns).where(eq(campaigns.status, "completed")),
    db.select({ n: sum(orders.amountCents) }).from(orders).where(inArray(orders.status, ["paid", "refunded", "partially_refunded"])),
    db.select({ n: sum(payments.refundedCents) }).from(payments),
    db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.status, "new")),
    db.select({ id: users.id, email: users.email, name: artistProfiles.artistName, createdAt: users.createdAt, verified: users.emailVerifiedAt }).from(users).leftJoin(artistProfiles, eq(artistProfiles.userId, users.id)).where(eq(users.role, "artist")).orderBy(desc(users.createdAt)).limit(6),
    db
      .select({ c: campaigns, paid: sql<boolean>`exists (select 1 from orders o where o.campaign_id = ${campaigns.id} and o.status in ('paid','partially_refunded'))` })
      .from(campaigns)
      .where(inArray(campaigns.status, ["submitted", "under_review"]))
      .orderBy(campaigns.submittedAt)
      .limit(6),
    db
      .select({ month: sql<string>`to_char(date_trunc('month', ${orders.paidAt}), 'YYYY-MM')`, total: sum(orders.amountCents) })
      .from(orders)
      .where(and(gte(orders.paidAt, since), inArray(orders.status, ["paid", "partially_refunded"])))
      .groupBy(sql`1`),
    db.select({ n: count() }).from(orders).where(eq(orders.status, "pending")),
    db.select({ n: count() }).from(emailOutbox).where(and(eq(emailOutbox.status, "failed"), gte(emailOutbox.createdAt, new Date(Date.now() - 7 * 86400_000)))),
  ]);

  const net = Number(revenue?.n ?? 0) - Number(refunds?.n ?? 0);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(since);
    d.setUTCMonth(since.getUTCMonth() + i);
    const key = d.toISOString().slice(0, 7);
    return { label: d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }), value: Number(monthly.find((m) => m.month === key)?.total ?? 0) };
  });

  return (
    <>
      <PageHeader title="Business overview" description="Customers, campaigns and revenue at a glance." />
      {isAdmin(user) && failedMails.n > 0 && (
        <p role="alert" className="mb-6 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">
          {failedMails.n} email{failedMails.n === 1 ? "" : "s"} could not be delivered in the last 7 days. <Link href="/admin/emails?status=failed" className="underline underline-offset-2">Check the email outbox</Link>.
        </p>
      )}
      <div className="card mb-6 grid grid-cols-2 gap-6 p-6 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Customers" value={<Link href="/admin/artists" className="hover:text-violet-400">{customers.n}</Link>} />
        <Stat label="Campaigns" value={<Link href="/admin/campaigns" className="hover:text-violet-400">{allCampaigns.n}</Link>} hint={awaitingPayment.n > 0 ? `Excl. drafts · ${awaitingPayment.n} awaiting payment` : "Excluding drafts"} />
        <Stat label="Active" value={<Link href="/admin/campaigns?status=in_progress" className="hover:text-violet-400">{active.n}</Link>} />
        <Stat label="Completed" value={<Link href="/admin/campaigns?status=completed" className="hover:text-violet-400">{completed.n}</Link>} />
        <Stat label="Net revenue" value={isAdmin(user) ? money(net) : "—"} hint="Service fees minus refunds" />
        <Stat label="New messages" value={<Link href="/admin/messages" className={newMessages.n > 0 ? "text-violet-400 hover:text-violet-300" : "hover:text-violet-400"}>{newMessages.n}</Link>} hint={newMessages.n > 0 ? "Waiting for a reply" : undefined} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Needs review" description="Submitted campaigns, oldest first." actions={<Link href="/admin/campaigns?status=submitted" className="text-[13px] text-fg-muted hover:text-fg">View all</Link>}>
          {toReview.length === 0 ? <p className="text-sm text-fg-muted">Nothing waiting. 🎉</p> : (
            <ul className="divide-y divide-white/[0.05]">
              {toReview.map(({ c, paid }) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Link href={`/admin/campaigns/${c.id}`} className="min-w-0"><span className="block truncate text-sm font-medium text-fg hover:text-violet-400">{c.name}</span><span className="text-xs text-fg-subtle">{c.artistName} · {c.packageName} · {c.submittedAt ? relative(c.submittedAt) : ""}</span></Link>
                  <span className="flex shrink-0 items-center gap-2">{!paid && <Badge tone="warning">Not paid</Badge>}<StatusBadge status={c.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Recent registrations" actions={<Link href="/admin/artists" className="text-[13px] text-fg-muted hover:text-fg">All artists</Link>}>
          {recentUsers.length === 0 ? <p className="text-sm text-fg-muted">No artists yet.</p> : (
            <ul className="divide-y divide-white/[0.05]">
              {recentUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Link href={`/admin/artists/${u.id}`} className="min-w-0 truncate text-sm text-fg hover:text-violet-400">{u.name ?? u.email}{u.name && <span className="block truncate text-xs text-fg-subtle">{u.email}</span>}</Link>
                  <span className="shrink-0 text-xs text-fg-subtle">{u.verified ? "" : "unverified · "}{relative(u.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        {isAdmin(user) && (
          <Section title="Paid service fees per month" description="Last 6 months, by payment date." className="xl:col-span-2">
            <MetricChart title="Paid service fees per month" data={months} format="money" />
          </Section>
        )}
      </div>
    </>
  );
}
