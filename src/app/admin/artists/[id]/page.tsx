import { desc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setUserRole } from "@/actions/admin";
import { db } from "@/db";
import { artistProfiles, campaigns, orders, users } from "@/db/schema";
import { CampaignTable } from "@/components/campaign-table";
import { Badge, OrderBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { PageHeader, Section } from "@/components/ui/page";
import { isAdmin, requireStaff } from "@/lib/auth/guards";
import { COUNTRIES } from "@/lib/constants";
import { date, dateTime, money } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { title: "Artist" };
  const [row] = await db.select({ name: artistProfiles.artistName, email: users.email }).from(users).leftJoin(artistProfiles, eq(artistProfiles.userId, users.id)).where(eq(users.id, id));
  return { title: row?.name ?? row?.email ?? "Artist" };
}

export default async function ArtistDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [u] = await db.select({ u: users, p: artistProfiles }).from(users).leftJoin(artistProfiles, eq(artistProfiles.userId, users.id)).where(eq(users.id, id));
  if (!u) notFound();
  const [list, orderList] = await Promise.all([
    db.select().from(campaigns).where(eq(campaigns.userId, id)).orderBy(desc(campaigns.createdAt)),
    db.select().from(orders).where(eq(orders.userId, id)).orderBy(desc(orders.createdAt)),
  ]);
  const p = u.p;
  const link = (href: string | null | undefined) => href ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-400 hover:underline">Open <ExternalLink className="h-3 w-3" /></a> : "—";

  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/artists" className="hover:text-fg">Artists</Link>} title={p?.artistName ?? u.u.email} description={<span className="flex flex-wrap items-center gap-2"><a href={`mailto:${u.u.email}`} className="hover:text-fg hover:underline">{u.u.email}</a>{u.u.emailVerifiedAt ? <Badge tone="success">Verified</Badge> : <Badge tone="warning">Unverified</Badge>}<Badge tone="violet">{u.u.role}</Badge></span>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Section title="Campaigns" className="[&>div]:p-0">{list.length ? <CampaignTable rows={list} hrefBase="/admin/campaigns" /> : <p className="p-5 text-sm text-fg-muted">No campaigns yet.</p>}</Section>
          <Section title="Orders">
            {orderList.length === 0 ? <p className="text-sm text-fg-muted">No orders.</p> : (
              <ul className="divide-y divide-white/[0.05]">
                {orderList.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                    <span><span className="font-mono text-xs text-fg">{o.reference}</span><span className="block text-xs text-fg-subtle">{o.packageName} · {dateTime(o.createdAt)}</span></span>
                    <span className="flex items-center gap-3"><span className="tabular-nums text-fg">{money(o.amountCents)}</span><OrderBadge status={o.status} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Profile">
            <dl className="divide-y divide-white/[0.05] text-sm">
              {([
                ["Country", p?.country ? COUNTRIES[p.country] : "—"], ["Genre", p?.genre ?? "—"],
                ["Spotify", link(p?.spotifyUrl)], ["Instagram", link(p?.instagramUrl)], ["TikTok", link(p?.tiktokUrl)],
                ["Joined", date(u.u.createdAt)], ["Last sign-in", dateTime(u.u.lastLoginAt)],
              ] as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 first:pt-0"><dt className="text-fg-subtle">{k}</dt><dd className="text-right text-fg">{v}</dd></div>)}
            </dl>
            {p?.bio && <p className="mt-4 whitespace-pre-line border-t border-white/[0.05] pt-4 text-sm leading-6 text-fg-muted">{p.bio}</p>}
          </Section>
          {isAdmin(staff) && staff.id !== u.u.id && (
            <Section title="Role" description="Managers can manage campaigns. Admins can also manage packages, content, refunds and roles.">
              <form action={setUserRole} className="flex gap-2">
                <input type="hidden" name="userId" value={u.u.id} />
                <Select name="role" defaultValue={u.u.role} aria-label="Role"><option value="artist">Artist</option><option value="manager">Campaign manager</option><option value="admin">Administrator</option></Select>
                <Button variant="secondary">Save</Button>
              </form>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
