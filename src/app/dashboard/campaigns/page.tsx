import { Megaphone, Plus } from "lucide-react";
import type { Metadata } from "next";
import { CampaignTable } from "@/components/campaign-table";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { listArtistCampaigns } from "@/lib/campaigns";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const list = await listArtistCampaigns(user.id);
  return (
    <>
      <PageHeader title="Campaigns" description="All your campaigns, including drafts." actions={<ButtonLink href="/dashboard/campaigns/new"><Plus className="h-4 w-4" /> New campaign</ButtonLink>} />
      {sp.deleted && <p role="status" className="mb-6 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-fg-muted">Draft deleted.</p>}
      {list.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-5 w-5" />} title="No campaigns yet" text="Create your first campaign to get your music in front of new listeners." action={<ButtonLink href="/dashboard/campaigns/new">Start your campaign</ButtonLink>} />
      ) : (
        <Section className="[&>div]:p-0"><CampaignTable rows={list} /></Section>
      )}
    </>
  );
}
