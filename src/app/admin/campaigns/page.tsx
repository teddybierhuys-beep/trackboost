import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import clsx from "clsx";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { campaigns, users } from "@/db/schema";
import { SearchBar } from "@/components/admin/search-bar";
import { CampaignTable } from "@/components/campaign-table";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { isAdmin, requireStaff } from "@/lib/auth/guards";
import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CAMPAIGN_STATUSES, STATUS_LABEL } from "@/lib/constants";

export const metadata: Metadata = { title: "Campaigns" };

export default async function AdminCampaigns({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; mine?: string }> }) {
  const me = await requireStaff();
  const sp = await searchParams;
  const status = (CAMPAIGN_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof CAMPAIGN_STATUSES)[number]) : null;
  const q = sp.q?.trim().slice(0, 100);

  const where: SQL[] = [status ? eq(campaigns.status, status) : sql`${campaigns.status} <> 'draft'`];
  if (q) where.push(or(ilike(campaigns.name, `%${q}%`), ilike(campaigns.artistName, `%${q}%`), ilike(campaigns.reference, `%${q}%`), ilike(users.email, `%${q}%`))!);
  if (sp.mine) where.push(eq(campaigns.managerId, me.id));

  const rows = await db
    .select({ c: campaigns, ownerEmail: users.email })
    .from(campaigns)
    .innerJoin(users, eq(users.id, campaigns.userId))
    .where(and(...where))
    // Review tabs work like a queue (oldest first); everything else shows the newest first.
    .orderBy(...(status === "submitted" || status === "under_review" ? [asc(campaigns.submittedAt)] : [desc(campaigns.submittedAt), desc(campaigns.createdAt)]))
    .limit(200);
  const counts = await db.select({ status: campaigns.status, n: sql<number>`count(*)::int` }).from(campaigns).groupBy(campaigns.status);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;

  const tab = (href: string, label: string, active: boolean, count?: number) => (
    <Link key={label} href={href} aria-current={active ? "page" : undefined} className={clsx("flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px]", active ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg")}>
      {label}{count !== undefined && <span className="tabular-nums text-fg-subtle">{count}</span>}
    </Link>
  );

  return (
    <>
      <PageHeader title="Campaigns" description="Review submissions, manage delivery and publish results." actions={isAdmin(me) && <ButtonLink href="/dashboard/campaigns/new" variant="secondary"><Plus className="h-4 w-4" /> Own release (internal)</ButtonLink>} />
      <nav aria-label="Filter by status" className="-mx-1 mb-5 flex gap-1 overflow-x-auto pb-1">
        {tab("/admin/campaigns", "All", !status && !sp.mine, counts.filter((c) => c.status !== "draft").reduce((t, c) => t + c.n, 0))}
        {tab("/admin/campaigns?mine=1", "Assigned to me", !!sp.mine)}
        {CAMPAIGN_STATUSES.filter((s) => s !== "draft").map((s) => tab(`/admin/campaigns?status=${s}`, STATUS_LABEL[s], status === s, n(s)))}
      </nav>
      <SearchBar q={q} placeholder="Search by campaign, artist, email or ID">{status && <input type="hidden" name="status" value={status} />}{sp.mine && <input type="hidden" name="mine" value="1" />}</SearchBar>
      {rows.length === 0 ? (
        <EmptyState title="No campaigns found" text="Try another filter or search term." />
      ) : (
        <Section className="[&>div]:p-0"><CampaignTable rows={rows.map((r) => ({ ...r.c, ownerEmail: r.ownerEmail }))} hrefBase="/admin/campaigns" showArtist /></Section>
      )}
    </>
  );
}
