import { eq, inArray } from "drizzle-orm";
import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteMetric, refundOrderAction } from "@/actions/admin";
import { db } from "@/db";
import { users } from "@/db/schema";
import { CampaignAnalytics, SOURCE_META } from "@/components/campaign-analytics";
import { CampaignDetails, StatusTrack, Timeline } from "@/components/campaign-parts";
import { OrderBadge, StatusBadge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader, Section } from "@/components/ui/page";
import { CopyButton } from "@/components/ui/copy-button";
import { isAdmin, requireStaff } from "@/lib/auth/guards";
import { getCampaignForViewer, getCampaignMetrics, getCampaignOrders, getCampaignTimeline } from "@/lib/campaigns";
import { STATUS_LABEL } from "@/lib/constants";
import { date, money } from "@/lib/format";
import { MetricsForm, PlanForm, QuickDecision, StatusForm, UpdateForm } from "./forms";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const user = await requireStaff();
  const row = await getCampaignForViewer((await params).id, user);
  return { title: row ? `${row.campaign.name} (${row.campaign.reference})` : "Campaign" };
}

export default async function AdminCampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ refunded?: string; error?: string; changed?: string; notified?: string; found?: string; prepared?: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  const row = await getCampaignForViewer(id, staff);
  if (!row) notFound();
  const c = row.campaign;

  const [timeline, metrics, campaignOrders, managers, [owner]] = await Promise.all([
    getCampaignTimeline(c.id, staff),
    getCampaignMetrics(c.id),
    getCampaignOrders(c.id),
    db.select({ id: users.id, email: users.email }).from(users).where(inArray(users.role, ["admin", "manager"])),
    db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, c.userId)),
  ]);
  const manager = managers.find((m) => m.id === c.managerId);
  const paid = campaignOrders.some((o) => o.status === "paid");
  const back = `/admin/campaigns/${c.id}`;

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/admin/campaigns" className="hover:text-fg">Campaigns</Link>}
        title={c.name}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{c.reference}</span><CopyButton value={c.reference} label="Copy campaign ID" /><StatusBadge status={c.status} /><span>by <Link href={`/admin/artists/${c.userId}`} className="text-fg hover:text-violet-400">{c.artistName}</Link> · {owner?.email ? <a href={`mailto:${owner.email}?subject=${encodeURIComponent(`Your campaign ${c.reference}`)}`} className="hover:text-fg hover:underline">{owner.email}</a> : null}</span></span>}
        actions={<a href={c.spotifyTrackUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-[13px] text-fg hover:border-white/20">Listen on Spotify ↗</a>}
      />
      {sp.changed && sp.changed in STATUS_LABEL && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Status changed to {STATUS_LABEL[sp.changed as keyof typeof STATUS_LABEL]}.{sp.notified ? " The artist was emailed." : ""}{sp.prepared !== undefined && <> {sp.found} new curators found on Spotify and {sp.prepared} pitch emails prepared. <Link href={`/admin/campaigns/${c.id}/pitches`} className="underline">Check and send them</Link>.</>}</p>}
      {sp.refunded && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Refund recorded.</p>}
      {sp.error && <p role="alert" className="mb-6 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">{sp.error}</p>}
      {!paid && c.status !== "draft" && <p className="mb-6 rounded-lg border border-warning/25 bg-warning/10 px-4 py-3 text-sm text-warning">The service fee for this campaign has not been paid yet.</p>}
      <div className="mb-6"><StatusTrack status={c.status} /></div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          {(c.status === "submitted" || c.status === "under_review") && (
            <Section title="Review decision" description="The artist is emailed automatically.">
              <QuickDecision campaignId={c.id} />
            </Section>
          )}
          <Section title="Artist's brief">
            <div className="space-y-5 text-sm">
              <div><h3 className="text-[13px] text-fg-subtle">Ideal audience</h3><p className="mt-1 whitespace-pre-line leading-6 text-fg">{c.audienceDescription}</p></div>
              <div><h3 className="text-[13px] text-fg-subtle">Goals</h3><p className="mt-1 whitespace-pre-line leading-6 text-fg">{c.goals}</p></div>
            </div>
          </Section>
          <Section title="Analytics (as the artist sees it)">
            <CampaignAnalytics metrics={metrics} />
          </Section>
          <Section title="Enter verified metrics" description="One row per reporting period. Every row needs a source.">
            <MetricsForm campaignId={c.id} />
            {metrics.length > 0 && (
              <ul className="mt-6 divide-y divide-white/[0.05] border-t border-white/[0.06]">
                {metrics.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                    <span className="text-fg">{date(m.periodStart)} – {date(m.periodEnd)}<span className="block text-xs text-fg-subtle">{SOURCE_META[m.source].label} · {m.sourceDetail}</span></span>
                    <form action={deleteMetric}>
                      <input type="hidden" name="metricId" value={m.id} /><input type="hidden" name="campaignId" value={c.id} />
                      <button aria-label="Delete metrics row" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Timeline" description="Internal notes are only visible to staff.">
            <div className="mb-8 rounded-xl border border-white/[0.06] bg-ink-900/50 p-4"><UpdateForm campaignId={c.id} /></div>
            <Timeline items={timeline} showInternal />
          </Section>
        </div>
        <div className="space-y-6">
          {isAdmin(staff) && (
            <Section title="Curator pitches" description="Prepare and send pitch emails to playlist curators who invite submissions.">
              <Link href={`/admin/campaigns/${c.id}/pitches`} className="text-sm font-medium text-violet-400 hover:underline">Open curator pitches →</Link>
            </Section>
          )}
          <Section title="Status"><StatusForm campaignId={c.id} status={c.status} /></Section>
          <Section title="Plan & assignment">
            <PlanForm campaignId={c.id} managers={managers} managerId={c.managerId ?? ""} startDate={c.startDate ?? ""} endDate={c.endDate ?? ""} progress={c.progress} />
          </Section>
          <Section title="Details"><CampaignDetails c={c} managerEmail={manager?.email} /></Section>
          {c.artworkFileId && (
            <Section title="Artwork">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${c.artworkFileId}`} alt="" className="aspect-square w-full rounded-lg object-cover" />
              <a href={`/api/files/${c.artworkFileId}`} download className="mt-3 inline-block text-[13px] text-violet-400 hover:underline">Download original</a>
            </Section>
          )}
          <Section title="Orders">
            {campaignOrders.length === 0 ? <p className="text-sm text-fg-muted">No orders.</p> : (
              <ul className="space-y-3">
                {campaignOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 text-sm">
                    <span><span className="font-mono text-xs text-fg-muted">{o.reference}</span><span className="block tabular-nums text-fg">{money(o.amountCents, o.currency)}</span></span>
                    <span className="flex items-center gap-2">
                      <OrderBadge status={o.status} />
                      {isAdmin(staff) && o.status === "paid" && (
                        <form action={refundOrderAction}><input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="back" value={back} /><ConfirmButton label="Refund" confirmLabel="Confirm refund" /></form>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
