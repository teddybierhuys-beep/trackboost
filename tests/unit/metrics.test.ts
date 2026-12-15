import { describe, expect, it } from "vitest";
import type { CampaignMetric } from "@/db/schema";
import { summarizeMetrics } from "@/lib/metrics";

const row = (o: Partial<CampaignMetric>): CampaignMetric => ({
  id: crypto.randomUUID(), campaignId: "c", periodStart: "2026-01-01", periodEnd: "2026-01-07",
  impressions: null, clicks: null, adSpendCents: null, spotifyProfileVisits: null,
  source: "ad_platform", sourceDetail: "x", enteredBy: null, createdAt: new Date(), ...o,
});

describe("summarizeMetrics", () => {
  it("returns null (not zero) when a metric was never provided", () => {
    const s = summarizeMetrics([row({ impressions: 1000, clicks: 20 })]);
    expect(s.adSpendCents).toBeNull();
    expect(s.spotifyProfileVisits).toBeNull();
    expect(s.cpcCents).toBeNull();
  });
  it("computes CTR and CPC only from rows where both inputs exist", () => {
    const s = summarizeMetrics([
      row({ impressions: 1000, clicks: 50, adSpendCents: 2500 }),
      row({ impressions: 1000, clicks: null, adSpendCents: 1000 }),
    ]);
    expect(s.impressions).toBe(2000);
    expect(s.ctr).toBeCloseTo(50 / 1000);
    expect(s.cpcCents).toBe(50);
    expect(s.adSpendCents).toBe(3500);
  });
  it("lists the distinct sources", () => {
    const s = summarizeMetrics([row({ impressions: 1, source: "manual" }), row({ impressions: 1, source: "ad_platform" }), row({ impressions: 1, source: "manual" })]);
    expect(s.sources.sort()).toEqual(["ad_platform", "manual"]);
  });
});
