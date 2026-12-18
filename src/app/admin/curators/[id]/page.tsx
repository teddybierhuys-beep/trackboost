import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { campaigns, curatorPitches, curators } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { dateTime } from "@/lib/format";
import { CuratorForm } from "../curator-form";

export const metadata: Metadata = { title: "Curator" };

export default async function CuratorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await db.select().from(curators).where(eq(curators.id, id));
  if (!c) notFound();
  const history = await db
    .select({ p: curatorPitches, campaign: campaigns.name, campaignId: campaigns.id })
    .from(curatorPitches)
    .innerJoin(campaigns, eq(campaigns.id, curatorPitches.campaignId))
    .where(eq(curatorPitches.curatorId, id))
    .orderBy(desc(curatorPitches.createdAt));
  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/curators" className="hover:text-fg">Curators</Link>} title={c.name} description={c.optedOut ? "This curator opted out and will never be emailed." : c.email} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Section className="min-w-0"><CuratorForm c={{ id: c.id, name: c.name, email: c.email, playlistName: c.playlistName, playlistUrl: c.playlistUrl, submissionSource: c.submissionSource, genres: c.genres, countries: c.countries, followers: c.followers === null ? "" : String(c.followers), notes: c.notes }} /></Section>
        <Section title="Pitch history">
          {history.length === 0 ? <p className="text-sm text-fg-subtle">No pitches yet.</p> : (
            <ul className="space-y-3 text-[13px]">
              {history.map(({ p, campaign, campaignId }) => (
                <li key={p.id}><Link href={`/admin/campaigns/${campaignId}/pitches`} className="text-fg hover:text-violet-400">{campaign}</Link> <Badge tone={p.status === "sent" ? "success" : p.status === "failed" ? "danger" : "neutral"}>{p.status}</Badge>{p.sentAt && <span className="block text-xs text-fg-subtle">{dateTime(p.sentAt)}</span>}</li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
