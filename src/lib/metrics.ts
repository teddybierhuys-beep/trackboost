import type { CampaignMetric } from "@/db/schema";

/** Totals and derived ratios. Ratios are only computed from rows where both inputs exist. */
export function summarizeMetrics(rows: CampaignMetric[]) {
  const sum = (k: "impressions" | "clicks" | "adSpendCents" | "spotifyProfileVisits") => {
    const vals = rows.map((r) => r[k]).filter((v): v is number => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  };
  const both = (a: "impressions" | "adSpendCents", b: "clicks") =>
    rows.filter((r) => r[a] !== null && r[b] !== null);
  const ctrRows = both("impressions", "clicks");
  const cpcRows = both("adSpendCents", "clicks");
  const imp = ctrRows.reduce((s, r) => s + r.impressions!, 0);
  const clk = ctrRows.reduce((s, r) => s + r.clicks!, 0);
  const spend = cpcRows.reduce((s, r) => s + r.adSpendCents!, 0);
  const clk2 = cpcRows.reduce((s, r) => s + r.clicks!, 0);
  return {
    impressions: sum("impressions"),
    clicks: sum("clicks"),
    adSpendCents: sum("adSpendCents"),
    spotifyProfileVisits: sum("spotifyProfileVisits"),
    ctr: imp > 0 ? clk / imp : null,
    cpcCents: clk2 > 0 ? spend / clk2 : null,
    sources: [...new Set(rows.map((r) => r.source))],
  };
}
