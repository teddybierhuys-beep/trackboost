import { BadgeCheck, Database, Info, PenLine, Plug } from "lucide-react";
import type { CampaignMetric } from "@/db/schema";
import { MetricChart, type ChartPoint } from "@/components/metric-chart";
import { Badge } from "@/components/ui/badge";
import { summarizeMetrics } from "@/lib/campaigns";
import { date, money, number, percent } from "@/lib/format";

export const SOURCE_META = {
  ad_platform: { label: "Ad platform data", icon: BadgeCheck, tone: "violet" as const, text: "Copied from the advertising platform's own reporting." },
  manual: { label: "Entered by TrackBoost", icon: PenLine, tone: "blue" as const, text: "Entered manually by your campaign manager." },
  integration: { label: "Authorised integration", icon: Plug, tone: "success" as const, text: "Retrieved automatically through an authorised integration." },
};

function Tile({ label, value, available, hint }: { label: string; value: string; available: boolean; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-4">
      <div className="text-[13px] text-fg-muted">{label}</div>
      {available ? (
        <div className="mt-1.5 text-xl font-semibold tabular-nums text-fg">{value}</div>
      ) : (
        <div className="mt-1.5 text-sm text-fg-subtle">Not available</div>
      )}
      {hint && <div className="mt-1 text-[11px] text-fg-subtle">{hint}</div>}
    </div>
  );
}

/**
 * Campaign analytics. Shows ONLY verified numbers stored in campaign_metrics,
 * always with their source. Never simulates or estimates anything.
 */
export function CampaignAnalytics({ metrics, spotifyIntegrationConfigured = false }: { metrics: CampaignMetric[]; spotifyIntegrationConfigured?: boolean }) {
  const s = summarizeMetrics(metrics);
  const label = (m: CampaignMetric) => (m.periodStart === m.periodEnd ? date(m.periodStart) : `${date(m.periodStart)} – ${date(m.periodEnd)}`).replace(/ \d{4}/g, "");
  const series = (pick: (m: CampaignMetric) => number | null): ChartPoint[] =>
    metrics.map((m) => ({ label: label(m), value: pick(m), detail: SOURCE_META[m.source].label }));

  if (metrics.length === 0) {
    return (
      <div className="flex gap-4 rounded-xl border border-white/[0.07] bg-ink-900/50 p-5">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-fg-subtle" aria-hidden />
        <div className="text-sm">
          <p className="font-medium text-fg">No verified results yet</p>
          <p className="mt-1 leading-6 text-fg-muted">
            Results appear here once your campaign is running and your manager has added verified numbers from the advertising platforms. We never show estimated or simulated figures.
          </p>
        </div>
      </div>
    );
  }

  const hasCtr = s.ctr !== null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        Sources in this report:
        {s.sources.map((src) => <Badge key={src} tone={SOURCE_META[src].tone}>{SOURCE_META[src].label}</Badge>)}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tile label="Ad impressions" value={number(s.impressions)} available={s.impressions !== null} />
        <Tile label="Ad clicks" value={number(s.clicks)} available={s.clicks !== null} />
        <Tile label="Click-through rate" value={percent(s.ctr)} available={hasCtr} hint="Clicks ÷ impressions" />
        <Tile label="Advertising spend" value={money(s.adSpendCents)} available={s.adSpendCents !== null} hint="Paid to ad platforms" />
        <Tile label="Cost per click" value={s.cpcCents === null ? "—" : money(Math.round(s.cpcCents))} available={s.cpcCents !== null} hint="Spend ÷ clicks" />
        <Tile label="Spotify profile visits" value={number(s.spotifyProfileVisits)} available={s.spotifyProfileVisits !== null} hint={s.spotifyProfileVisits === null ? "Only shown when verified" : undefined} />
      </div>

      {metrics.length > 1 && (
        <div className="grid gap-6 md:grid-cols-2">
          {[
            { title: "Ad impressions per period", data: series((m) => m.impressions) },
            { title: "Ad clicks per period", data: series((m) => m.clicks) },
            { title: "Advertising spend per period", data: series((m) => m.adSpendCents), format: "money" as const },
            { title: "Click-through rate per period", data: series((m) => (m.impressions && m.clicks !== null ? m.clicks / m.impressions : null)), format: "percent" as const, kind: "line" as const },
          ]
            .filter((c) => c.data.some((d) => d.value !== null))
            .map((c) => (
              <div key={c.title}>
                <h3 className="mb-3 text-[13px] font-medium text-fg-muted">{c.title}</h3>
                <MetricChart title={c.title} data={c.data} format={c.format} kind={c.kind} />
              </div>
            ))}
        </div>
      )}

      <details className="group rounded-xl border border-white/[0.07]">
        <summary className="cursor-pointer list-none px-4 py-3 text-[13px] font-medium text-fg-muted hover:text-fg">Show data table</summary>
        <div className="overflow-x-auto border-t border-white/[0.06]">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="text-fg-subtle">
              <tr>{["Period", "Impressions", "Clicks", "Spend", "Profile visits", "Source"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-fg">
              {metrics.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{date(m.periodStart)} – {date(m.periodEnd)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{number(m.impressions)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{number(m.clicks)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{money(m.adSpendCents)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{number(m.spotifyProfileVisits)}</td>
                  <td className="px-4 py-2.5"><span className="text-fg-muted">{SOURCE_META[m.source].label}</span><span className="block text-[11px] text-fg-subtle">{m.sourceDetail}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {!spotifyIntegrationConfigured && (
        <div className="flex gap-3 rounded-xl border border-blue-500/20 bg-blue-500/[0.05] p-4 text-[13px] leading-6 text-fg-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden />
          <p>
            <span className="font-medium text-fg">Spotify statistics:</span> no Spotify integration is connected, so streams and listener numbers are not shown here. Spotify only shares these with the artist (in Spotify for Artists). Profile visits appear above only when your manager has verified them.
          </p>
        </div>
      )}
    </div>
  );
}
