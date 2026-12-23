import { eq } from "drizzle-orm";
import { Check, CreditCard, MessageCircle, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDraft, payOrder } from "@/actions/campaigns";
import { db } from "@/db";
import { packages, users } from "@/db/schema";
import { CampaignAnalytics } from "@/components/campaign-analytics";
import { CampaignDetails, ProgressBar, StatusTrack, Timeline } from "@/components/campaign-parts";
import { OrderBadge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CopyButton } from "@/components/ui/copy-button";
import { PrintButton } from "@/components/ui/print-button";
import { PageHeader, Section } from "@/components/ui/page";
import { ReleasePlan } from "@/components/release-plan";
import { ContactedCurators } from "@/components/contacted-curators";
import { getContactedCurators } from "@/lib/pitches";
import { requireUser } from "@/lib/auth/guards";
import { getCampaignForViewer, getCampaignMetrics, getCampaignOrders, getCampaignTimeline } from "@/lib/campaigns";
import { date, money } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const user = await requireUser();
  const row = await getCampaignForViewer((await params).id, user);
  return { title: row && row.campaign.userId === user.id ? row.campaign.name : "Campaign" };
}

export default async function CampaignDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const row = await getCampaignForViewer(id, user);
  // Artists only see their own campaigns; staff use the admin view.
  if (!row || row.campaign.userId !== user.id) notFound();
  const c = row.campaign;

  const [timeline, metrics, campaignOrders, manager, contacted, pkg] = await Promise.all([
    getCampaignTimeline(c.id, user),
    getCampaignMetrics(c.id),
    getCampaignOrders(c.id),
    c.managerId ? db.select({ email: users.email }).from(users).where(eq(users.id, c.managerId)).then((r) => r[0]) : null,
    getContactedCurators(c.id),
    c.packageId ? db.select({ kind: packages.kind }).from(packages).where(eq(packages.id, c.packageId)).then((r) => r[0]) : null,
  ]);
  const outreach = pkg?.kind === "outreach";
  const unpaid = campaignOrders.find((o) => o.status === "pending" || o.status === "failed" || o.status === "cancelled");
  const paid = campaignOrders.find((o) => o.status !== "pending" && o.status !== "failed" && o.status !== "cancelled");
  const features = row.pkg?.features ?? [];

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/dashboard/campaigns" className="hover:text-fg">Campaigns</Link>}
        title={c.name}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{c.reference}</span><CopyButton value={c.reference} label="Copy campaign ID" /><StatusBadge status={c.status} /></span>}
        actions={
          c.status === "draft" ? (
            <>
              <form action={deleteDraft}><input type="hidden" name="campaignId" value={c.id} /><ConfirmButton label="Delete draft" confirmLabel="Click again to delete" size="md" /></form>
              <ButtonLink href={`/dashboard/campaigns/new?draft=${c.id}`}><Pencil className="h-4 w-4" /> Continue editing</ButtonLink>
            </>
          ) : unpaid && !paid ? (
            <form action={payOrder}><input type="hidden" name="orderId" value={unpaid.id} /><Button><CreditCard className="h-4 w-4" /> Complete payment</Button></form>
          ) : (
            <>
            {c.status === "completed" && <PrintButton />}
            <ButtonLink variant="secondary" href={`/contact?subject=${encodeURIComponent(`Question about campaign ${c.reference}`)}`}><MessageCircle className="h-4 w-4" /> Ask a question</ButtonLink>
            </>
          )
        }
      />
      {sp.saved && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Draft saved. You can continue editing it any time.</p>}
      {unpaid && !paid && c.status !== "draft" && (
        <div className="mb-6 rounded-xl border border-warning/25 bg-warning/[0.07] p-4 text-sm text-fg-muted">
          <span className="font-medium text-warning">Payment pending.</span> Your campaign has been submitted. We start reviewing it once the payment of {money(unpaid.amountCents)} is complete.
        </div>
      )}

      <div className="mb-6"><StatusTrack status={c.status} /></div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Section title="Performance" description="Verified results only. Each number shows where it came from.">
            <CampaignAnalytics metrics={metrics} />
          </Section>
          <Section title="Timeline" description="Status changes, progress updates and reports from your campaign manager.">
            <Timeline items={timeline} />
          </Section>
          {(outreach || contacted.length > 0) && (
            <Section title="Curators contacted" description="Playlist curators who publicly invite submissions and received a personal pitch for your song.">
              <ContactedCurators rows={contacted} outreach={outreach} />
            </Section>
          )}
          <Section title="Your release plan" description={c.releaseDate ? `Built from your release date, ${date(c.releaseDate)}.` : undefined}>
            <ReleasePlan releaseDate={c.releaseDate} />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Campaign details">
            {c.status !== "draft" && <div className="mb-5"><ProgressBar value={c.progress} /></div>}
            <CampaignDetails c={c} managerEmail={manager?.email} />
          </Section>
          <Section title="Services being delivered">
            <ul className="space-y-2.5">
              {features.map((f) => <li key={f} className="flex gap-2.5 text-sm text-fg"><Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />{f}</li>)}
              {features.length === 0 && <li className="text-sm text-fg-muted">{c.packageName} package</li>}
            </ul>
          </Section>
          {c.artworkFileId && (
            <Section title="Artwork">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${c.artworkFileId}`} alt={`Artwork for ${c.name}`} className="aspect-square w-full rounded-lg object-cover" loading="lazy" decoding="async" />
            </Section>
          )}
          {campaignOrders.length > 0 && (
            <Section title="Payment">
              <ul className="space-y-3 text-sm">
                {campaignOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3">
                    <span><span className="font-mono text-xs text-fg-muted">{o.reference}</span><span className="block tabular-nums text-fg">{money(o.amountCents, o.currency)}</span></span>
                    <OrderBadge status={o.status} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
