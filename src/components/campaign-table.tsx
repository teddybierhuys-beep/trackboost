import Link from "next/link";
import type { Campaign } from "@/db/schema";
import { StatusBadge } from "@/components/ui/badge";
import { date, money } from "@/lib/format";

export function CampaignTable({ rows, hrefBase = "/dashboard/campaigns", showArtist = false }: { rows: (Campaign & { ownerEmail?: string })[]; hrefBase?: string; showArtist?: boolean }) {
  return (
    <>
    {/* Phones: simple cards instead of a wide table that needs sideways scrolling. */}
    <ul className="divide-y divide-white/[0.05] sm:hidden">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={`${hrefBase}/${c.id}`} className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.02]">
            <span className="min-w-0">
              <span className="block truncate font-medium text-fg">{c.name}</span>
              <span className="block text-[12px] text-fg-subtle">{showArtist ? `${c.artistName} · ` : ""}{c.packageName} · {money(c.packagePriceCents)}</span>
              <span className="block text-[12px] text-fg-subtle">{c.startDate ? `${date(c.startDate)} – ${date(c.endDate)}` : "To be scheduled"}</span>
            </span>
            <StatusBadge status={c.status} />
          </Link>
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto sm:block">
      <table className="w-full min-w-[680px] text-left text-sm">
        <caption className="sr-only">Campaigns</caption>
        <thead className="text-[12px] text-fg-subtle">
          <tr className="border-b border-white/[0.06]">
            <th className="px-5 py-3 font-medium">Campaign</th>
            {showArtist && <th className="px-5 py-3 font-medium">Artist</th>}
            <th className="px-5 py-3 font-medium">Package</th>
            <th className="px-5 py-3 font-medium">Status</th>
            <th className="px-5 py-3 font-medium">Dates</th>
            <th className="px-5 py-3 text-right font-medium">Fee</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((c) => (
            <tr key={c.id} className="group relative hover:bg-white/[0.02]">
              <td className="px-5 py-3.5">
                <Link href={`${hrefBase}/${c.id}`} className="font-medium text-fg after:absolute after:inset-0 group-hover:text-violet-400">{c.name}</Link>
                <div className="font-mono text-[11px] text-fg-subtle">{c.reference}</div>
              </td>
              {showArtist && <td className="px-5 py-3.5 text-fg-muted">{c.artistName}<div className="text-[11px] text-fg-subtle">{c.ownerEmail}</div></td>}
              <td className="px-5 py-3.5 text-fg-muted">{c.packageName}</td>
              <td className="px-5 py-3.5"><StatusBadge status={c.status} /></td>
              <td className="px-5 py-3.5 whitespace-nowrap text-fg-muted">{c.startDate ? `${date(c.startDate)} – ${date(c.endDate)}` : <span className="text-fg-subtle">To be scheduled</span>}</td>
              <td className="px-5 py-3.5 text-right tabular-nums text-fg-muted">{money(c.packagePriceCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
