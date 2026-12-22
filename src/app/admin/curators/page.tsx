import { count, desc, eq } from "drizzle-orm";
import { ExternalLink, ListMusic, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toggleCuratorOptOut } from "@/actions/curators";
import { db } from "@/db";
import { curatorPitches, curators } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { COUNTRIES } from "@/lib/constants";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Curators" };

export default async function CuratorsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [list, sent] = await Promise.all([
    db.select().from(curators).orderBy(desc(curators.createdAt)),
    db.select({ curatorId: curatorPitches.curatorId, n: count() }).from(curatorPitches).where(eq(curatorPitches.status, "sent")).groupBy(curatorPitches.curatorId),
  ]);
  const sentBy = new Map(sent.map((s) => [s.curatorId, s.n]));

  return (
    <>
      <PageHeader
        title="Curators"
        description="Playlist curators who publicly invite submissions. Pitch emails are prepared per campaign (open a campaign → Curator pitches). We never pay for placements."
        actions={<><a href="/admin/curators/export" download className="inline-flex h-10 items-center rounded-lg px-4 text-sm text-fg-muted hover:bg-white/[0.05] hover:text-fg">Export CSV</a><ButtonLink href="/admin/curators/new"><Plus className="h-4 w-4" /> Add curator</ButtonLink></>}
      />
      {sp.saved && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Curator saved.</p>}

      <div className="space-y-6">
        <Section title={`All curators (${list.length})`} className="[&>div]:p-0">
          {list.length === 0 ? (
            <div className="p-5"><EmptyState icon={<ListMusic className="h-5 w-5" />} title="No curators yet" text="Add a curator or import the Playlist Finder's CSV file below." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead className="text-xs text-fg-subtle"><tr className="border-b border-white/[0.06]">
                  <th className="px-5 py-2.5 font-medium">Curator</th><th className="px-3 py-2.5 font-medium">Playlist</th><th className="px-3 py-2.5 font-medium">Focus</th><th className="px-3 py-2.5 text-right font-medium">Followers</th><th className="px-3 py-2.5 text-right font-medium">Pitches sent</th><th className="px-5 py-2.5"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {list.map((c) => (
                    <tr key={c.id} className="align-top">
                      <td className="px-5 py-3"><Link href={`/admin/curators/${c.id}`} className="font-medium text-fg hover:text-violet-400">{c.name}</Link><span className="block text-xs text-fg-subtle">{c.email}</span>{c.optedOut && <span className="mt-1 inline-block"><Badge tone="danger">Opted out</Badge></span>}</td>
                      <td className="px-3 py-3"><a href={c.playlistUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-fg-muted hover:text-violet-400">{c.playlistName} <ExternalLink className="h-3 w-3" /></a></td>
                      <td className="px-3 py-3 text-xs text-fg-muted">{c.genres.length ? c.genres.join(", ") : "Any genre"}<span className="block text-fg-subtle">{c.countries.length ? c.countries.map((x) => COUNTRIES[x] ?? x).join(", ") : "International"}</span></td>
                      <td className="px-3 py-3 text-right tabular-nums text-fg-muted">{c.followers === null ? <span className="text-fg-subtle">Not available</span> : c.followers.toLocaleString("en")}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-fg-muted">{sentBy.get(c.id) ?? 0}</td>
                      <td className="px-5 py-3 text-right">
                        <form action={toggleCuratorOptOut}><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="ghost">{c.optedOut ? "Allow emails again" : "Mark as opted out"}</Button></form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
        <Section title="Import from CSV" description="Upload the Playlist Finder's playlists.csv (or a CSV with name, email, playlist, playlist_url). Existing email addresses are not added twice.">
          <ImportForm />
        </Section>
      </div>
    </>
  );
}
