import { and, desc, eq, inArray, sum } from "drizzle-orm";
import { CheckCircle2, CreditCard, FileText, Megaphone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { campaignUpdates, campaigns, orders } from "@/db/schema";
import { CampaignTable } from "@/components/campaign-table";
import { EmailVerifyBanner } from "@/components/email-verify-banner";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Section, Stat } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { ACTIVE_STATUSES } from "@/lib/constants";
import { date, money, relative } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string; verified?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [list, [spend], activity, unpaid] = await Promise.all([
    db.select().from(campaigns).where(eq(campaigns.userId, user.id)).orderBy(desc(campaigns.updatedAt)),
    db.select({ total: sum(orders.amountCents) }).from(orders).where(and(eq(orders.userId, user.id), inArray(orders.status, ["paid", "partially_refunded"]))),
    db
      .select({ u: campaignUpdates, name: campaigns.name, id: campaigns.id })
      .from(campaignUpdates)
      .innerJoin(campaigns, eq(campaigns.id, campaignUpdates.campaignId))
      .where(and(eq(campaigns.userId, user.id), eq(campaignUpdates.visibility, "artist")))
      .orderBy(desc(campaignUpdates.createdAt))
      .limit(8),
    db
      .select({ campaignId: campaigns.id, name: campaigns.name, amount: orders.amountCents, currency: orders.currency })
      .from(orders)
      .innerJoin(campaigns, eq(campaigns.id, orders.campaignId))
      .where(and(eq(orders.userId, user.id), inArray(orders.status, ["pending", "failed", "cancelled"]), inArray(campaigns.status, ["submitted"]))),
  ]);
  const drafts = list.filter((c) => c.status === "draft");
  const active = list.filter((c) => (ACTIVE_STATUSES as readonly string[]).includes(c.status));
  const completed = list.filter((c) => c.status === "completed");
  const nextEnd = active.map((c) => c.endDate).filter(Boolean).sort()[0];

  return (
    <>
      <PageHeader
        title={`Welcome${sp.welcome ? "" : " back"}, ${user.artistName ?? "artist"}`}
        description="Your campaigns, their status and your latest updates."
        actions={<ButtonLink href="/dashboard/campaigns/new"><Plus className="h-4 w-4" /> New campaign</ButtonLink>}
      />
      {sp.verified && <p role="status" className="mb-6 flex items-center gap-2 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> Your email address is confirmed.</p>}
      <EmailVerifyBanner verified={!!user.emailVerifiedAt} email={user.email} />
      {unpaid.map((o) => (
        <div key={o.campaignId} className="mb-4 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning/[0.07] p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5 text-fg-muted"><CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span><span className="font-medium text-warning">Payment pending</span> for “{o.name}” ({money(o.amount, o.currency)}). We start reviewing once it’s paid.</span></p>
          <ButtonLink href={`/dashboard/campaigns/${o.campaignId}`} size="sm">Complete payment</ButtonLink>
        </div>
      ))}
      {drafts.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5 text-fg-muted"><FileText className="mt-0.5 h-4 w-4 shrink-0" /><span>You have {drafts.length === 1 ? `a draft: “${drafts[0].name}”` : `${drafts.length} drafts`}. Finish and submit when you’re ready.</span></p>
          <ButtonLink href={drafts.length === 1 ? `/dashboard/campaigns/new?draft=${drafts[0].id}` : "/dashboard/campaigns"} size="sm" variant="secondary">{drafts.length === 1 ? "Continue draft" : "View drafts"}</ButtonLink>
        </div>
      )}

      <div className="card mb-6 grid grid-cols-2 gap-6 p-6 lg:grid-cols-4">
        <Stat label="Active campaigns" value={active.length} />
        <Stat label="Completed" value={completed.length} />
        <Stat label="Service fees paid" value={money(Number(spend?.total ?? 0))} hint="Advertising budgets not included" />
        <Stat label="Next campaign end" value={<span className="text-lg">{nextEnd ? date(nextEnd) : "Not scheduled yet"}</span>} />
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="Start your first campaign"
          text="1. Choose a package. 2. Add your Spotify track and tell us who it's for. 3. Pay the service fee. We review every submission personally, usually within two working days."
          action={<ButtonLink href="/dashboard/campaigns/new">Start your campaign</ButtonLink>}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <Section title="Your campaigns" actions={<Link href="/dashboard/campaigns" className="text-[13px] text-fg-muted hover:text-fg">View all ({list.length})</Link>} className="[&>div]:p-0">
            <CampaignTable rows={list.slice(0, 6)} />
          </Section>
          <Section title="Recent activity">
            {activity.length === 0 ? (
              <p className="text-sm text-fg-muted">Updates from your campaign manager appear here.</p>
            ) : (
              <ol className="space-y-5">
                {activity.map(({ u, name, id }) => (
                  <li key={u.id} className="relative pl-5 before:absolute before:left-0 before:top-1.5 before:h-2 before:w-2 before:rounded-full before:bg-violet-500/70">
                    <Link href={`/dashboard/campaigns/${id}`} className="text-[13px] font-medium text-fg hover:text-violet-400">{name}</Link>
                    <span className="ml-2 text-[11px] text-fg-subtle">{u.kind === "report" ? "Report" : u.kind === "status_change" ? "Status" : "Update"}</span>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-fg-muted">{u.body}</p>
                    <p className="mt-1 text-[11px] text-fg-subtle">{relative(u.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      )}
    </>
  );
}
