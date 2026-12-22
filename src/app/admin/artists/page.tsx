import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { artistProfiles, campaigns, users } from "@/db/schema";
import { SearchBar } from "@/components/admin/search-bar";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireStaff } from "@/lib/auth/guards";
import { COUNTRIES } from "@/lib/constants";
import { date, relative } from "@/lib/format";

export const metadata: Metadata = { title: "Artists" };

export default async function ArtistsPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 100);
  const where: SQL[] = [eq(users.role, sp.role === "staff" ? users.role : "artist")];
  if (sp.role === "staff") where[0] = sql`${users.role} <> 'artist'`;
  if (q) where.push(or(ilike(users.email, `%${q}%`), ilike(artistProfiles.artistName, `%${q}%`), ilike(artistProfiles.genre, `%${q}%`))!);

  const rows = await db
    .select({
      id: users.id, email: users.email, role: users.role, verified: users.emailVerifiedAt, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt,
      name: artistProfiles.artistName, genre: artistProfiles.genre, country: artistProfiles.country,
      campaigns: sql<number>`(select count(*)::int from ${campaigns} where ${campaigns.userId} = ${users.id} and ${campaigns.status} <> 'draft')`,
    })
    .from(users)
    .leftJoin(artistProfiles, eq(artistProfiles.userId, users.id))
    .where(and(...where))
    .orderBy(desc(users.createdAt))
    .limit(200);

  return (
    <>
      <PageHeader title={sp.role === "staff" ? "Staff" : "Artists"} description="Registered accounts. Only staff can see this list." actions={
        <Link href={sp.role === "staff" ? "/admin/artists" : "/admin/artists?role=staff"} className="text-[13px] text-fg-muted hover:text-fg">{sp.role === "staff" ? "Show artists" : "Show staff accounts"}</Link>
      } />
      <SearchBar q={q} placeholder="Search by artist name, email or genre">{sp.role && <input type="hidden" name="role" value={sp.role} />}</SearchBar>
      {rows.length === 0 ? <EmptyState title="No accounts found" text="Try a different search." /> : (
        <Section className="[&>div]:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <caption className="sr-only">Accounts</caption>
              <thead className="text-[12px] text-fg-subtle"><tr className="border-b border-white/[0.06]">{["Artist", "Genre", "Country", "Campaigns", "Joined", "Last sign-in", ""].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr key={r.id} className="group relative hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5"><Link href={`/admin/artists/${r.id}`} className="font-medium text-fg after:absolute after:inset-0 group-hover:text-violet-400">{r.name ?? "—"}</Link><div className="text-xs text-fg-subtle">{r.email}</div></td>
                    <td className="px-5 py-3.5 text-fg-muted">{r.genre ?? "—"}</td>
                    <td className="px-5 py-3.5 text-fg-muted">{r.country ? COUNTRIES[r.country] : "—"}</td>
                    <td className="px-5 py-3.5 tabular-nums text-fg-muted">{r.campaigns}</td>
                    <td className="px-5 py-3.5 text-fg-muted">{date(r.createdAt)}</td>
                    <td className="px-5 py-3.5 text-fg-muted">{r.lastLoginAt ? relative(r.lastLoginAt) : <span className="text-fg-subtle">Never</span>}</td>
                    <td className="px-5 py-3.5 text-right">{!r.verified && <Badge tone="warning">Unverified</Badge>}{r.role !== "artist" && <Badge tone="violet">{r.role}</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}
