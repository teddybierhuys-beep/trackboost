import { ListMusic, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { preparePitches } from "@/actions/curators";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { COUNTRIES } from "@/lib/constants";
import { env } from "@/lib/env";
import { getCampaignForPitching, getCampaignPitches, isPitchable, pitchLimits, refreshDraftNames, sentInLast24h } from "@/lib/pitches";
import { spotifyConfigured } from "@/lib/spotify";
import { CURATOR_TARGET } from "@/lib/curator-search";
import { FindCurators } from "./find-curators";
import { PitchRow } from "./pitch-row";
import { PitchSender } from "./pitch-sender";

export const metadata: Metadata = { title: "Curator pitches" };

export default async function PitchesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ prepared?: string; error?: string; added?: string; auto?: string; note?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await searchParams;
  const c = await getCampaignForPitching(id);
  if (!c) notFound();
  // Drafts always use the title and artist as they appear on Spotify.
  await refreshDraftNames(c);
  const [rows, sentToday] = await Promise.all([getCampaignPitches(id), sentInLast24h()]);
  const limits = pitchLimits();
  const active = rows.filter(({ pitch, delivery }) => (pitch.status === "draft" || pitch.status === "sending" || pitch.status === "sent") && delivery !== "bounced").length;
  const provider = env().EMAIL_PROVIDER;
  const pitchable = isPitchable(c);
  const queued = rows.filter((r) => r.pitch.status === "draft" && r.pitch.selected && !r.curator.optedOut).length;
  const prepared = sp.prepared !== undefined ? Number(sp.prepared) : null;

  return (
    <>
      <PageHeader
        eyebrow={<Link href={`/admin/campaigns/${c.id}`} className="hover:text-fg">{c.name}</Link>}
        title="Curator pitches"
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{c.reference}</span><StatusBadge status={c.status} /><span>{c.genre} · {c.targetCountries.map((x) => COUNTRIES[x] ?? x).join(", ")}</span></span>}
        actions={<ButtonLink href="/admin/curators" variant="secondary"><ListMusic className="h-4 w-4" /> Manage curators</ButtonLink>}
      />
      {provider === "outbox" && <p className="mb-6 rounded-lg border border-warning/25 bg-warning/10 px-4 py-3 text-sm text-warning">Test mode: no email provider is connected, so pitches are stored in the Email outbox but NOT delivered to curators.</p>}
      {prepared !== null && (
        <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">
          {sp.added !== undefined && `${sp.auto ? "Curators searched automatically: " : ""}${sp.added} new curator${sp.added === "1" ? "" : "s"} added to your list. `}
          {sp.note && `${sp.note} `}
          {prepared === 0 ? "No new emails: everyone who fits has already been pitched this track. Try “Find more curators” with other words." : `${prepared} pitch email${prepared === 1 ? "" : "s"} prepared. Check them below, then press Send all.`}
        </p>
      )}
      {sp.error && <p role="alert" className="mb-6 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">{sp.error}</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Section
            title={`Emails (${rows.length})`}
            description={`${active} of ${CURATOR_TARGET} curators we aim for${active < CURATOR_TARGET && pitchable ? " — use “Find more curators” below to add more" : ""}. Untick an email to leave it out, or open it to change the text. A curator never gets the same track twice. At most ${limits.daily} emails go out per 24 hours, so a bigger list takes more than a day.`}
            actions={pitchable && <form action={preparePitches}><input type="hidden" name="campaignId" value={c.id} /><Button size="sm" variant="secondary"><Sparkles className="h-4 w-4" /> Prepare emails</Button></form>}
          >
            {rows.length === 0 ? (
              <EmptyState icon={<ListMusic className="h-5 w-5" />} title="No emails prepared yet" text={pitchable ? "Use “Find curators” below. Matching curators are added and an email is written for each." : "Approve the campaign first. Curators are then searched and emails prepared automatically."} />
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {rows.map(({ pitch, curator, delivery }) => (
                  <PitchRow key={pitch.id} pitch={{ id: pitch.id, subject: pitch.subject, body: pitch.body, selected: pitch.selected, status: pitch.status, error: pitch.error, sentAt: pitch.sentAt?.toISOString() ?? null, outcome: pitch.outcome, delivery, replyAt: pitch.replyAt?.toISOString() ?? null, replySnippet: pitch.replySnippet, replyMentionsAdded: pitch.replyMentionsAdded }} curator={{ name: curator.name, email: curator.email, playlistName: curator.playlistName, playlistUrl: curator.playlistUrl, followers: curator.followers, optedOut: curator.optedOut, submissionSource: curator.submissionSource }} />
                ))}
              </ul>
            )}
          </Section>
          {pitchable && (
            <Section title={rows.length ? "Find more curators" : "Find curators"} description={`Searches Spotify playlists for ${c.genre} in ${c.targetCountries.map((x) => COUNTRIES[x] ?? x).join(", ")}..`}>
              <FindCurators campaignId={c.id} configured={spotifyConfigured()} defaultKeywords="" />
            </Section>
          )}
        </div>
        <div className="space-y-6">
          <Section title="Send">
            <PitchSender campaignId={c.id} queued={queued} sentToday={sentToday} daily={limits.daily} intervalSeconds={limits.intervalSeconds} disabled={!pitchable} />
          </Section>
          <Section title="Safety rules">
            <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-fg-muted">
              <li>At most {limits.daily} pitch emails in any 24 hours (all campaigns together).</li>
              <li>{limits.intervalSeconds} seconds between two emails.</li>
              <li>Only curators who publicly invite submissions. Opted-out curators are skipped.</li>
              <li>Every email says no payment is involved and how to opt out.</li>
            </ul>
            <p className="mt-3 text-xs text-fg-subtle"><Badge>{provider === "outbox" ? "Test mode" : "Resend"}</Badge> Sent emails also appear in the Email outbox.</p>
          </Section>
        </div>
      </div>
    </>
  );
}
