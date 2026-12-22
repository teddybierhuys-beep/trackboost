import clsx from "clsx";
import { Megaphone, Plus } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { CampaignTable } from "@/components/campaign-table";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { listArtistCampaigns } from "@/lib/campaigns";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ deleted?: string; show?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const all = await listArtistCampaigns(user.id);
  const FILTERS = [
    { key: "", label: "All", match: () => true },
    { key: "active", label: "Active", match: (s: string) => ["submitted", "under_review", "approved", "in_progress"].includes(s) },
    { key: "completed", label: "Completed", match: (s: string) => s === "completed" },
    { key: "draft", label: "Drafts", match: (s: string) => s === "draft" },
  ];
  const filter = FILTERS.find((f) => f.key === (sp.show ?? "")) ?? FILTERS[0];
  const list = all.filter((c) => filter.match(c.status));
  return (
    <>
      <PageHeader title="Campaigns" description="All your campaigns, including drafts." actions={<ButtonLink href="/dashboard/campaigns/new"><Plus className="h-4 w-4" /> New campaign</ButtonLink>} />
      {sp.deleted && <p role="status" className="mb-6 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-fg-muted">Draft deleted.</p>}
      {all.length > 0 && (
        <nav aria-label="Filter campaigns" className="mb-5 flex gap-1 overflow-x-auto">
          {FILTERS.map((f) => {
            const n = all.filter((c) => f.match(c.status)).length;
            return (
              <Link key={f.key} href={f.key ? `/dashboard/campaigns?show=${f.key}` : "/dashboard/campaigns"} aria-current={filter.key === f.key ? "page" : undefined} className={clsx("flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px]", filter.key === f.key ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg")}>
                {f.label}<span className="tabular-nums text-fg-subtle">{n}</span>
              </Link>
            );
          })}
        </nav>
      )}
      {all.length > 0 && list.length === 0 ? (
        <EmptyState title={`No ${filter.label.toLowerCase()} campaigns`} text="Choose another filter above." />
      ) : list.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-5 w-5" />} title="No campaigns yet" text="Create your first campaign to get your music in front of new listeners." action={<ButtonLink href="/dashboard/campaigns/new">Start your campaign</ButtonLink>} />
      ) : (
        <Section className="[&>div]:p-0"><CampaignTable rows={list} /></Section>
      )}
    </>
  );
}
