import { describe, expect, it } from "vitest";
import { campaignSchema, normalizeSpotifyTrackUrl } from "@/lib/validation";
import { dateTime, plural, relative } from "@/lib/format";
import { templates } from "@/lib/email/templates";

const ID = "4uLU6hMCjMI75M1A2tKUQC";

describe("normalizeSpotifyTrackUrl", () => {
  it("removes ?si= tracking", () => expect(normalizeSpotifyTrackUrl(`https://open.spotify.com/track/${ID}?si=abc123`)).toBe(`https://open.spotify.com/track/${ID}`));
  it("accepts spotify: URIs", () => expect(normalizeSpotifyTrackUrl(`spotify:track:${ID}`)).toBe(`https://open.spotify.com/track/${ID}`));
  it("adds https:// and drops intl- prefixes", () => expect(normalizeSpotifyTrackUrl(`open.spotify.com/intl-nl/track/${ID}`)).toBe(`https://open.spotify.com/track/${ID}`));
  it("leaves other links alone so validation can explain", () => expect(normalizeSpotifyTrackUrl(" https://example.com/x ")).toBe("https://example.com/x"));
  it("is used by the campaign schema", () => {
    const r = campaignSchema.pick({ spotifyTrackUrl: true }).safeParse({ spotifyTrackUrl: `spotify:track:${ID}` });
    expect(r.success && r.data.spotifyTrackUrl).toBe(`https://open.spotify.com/track/${ID}`);
  });
  it("still rejects albums", () => {
    expect(campaignSchema.pick({ spotifyTrackUrl: true }).safeParse({ spotifyTrackUrl: `https://open.spotify.com/album/${ID}` }).success).toBe(false);
  });
});

describe("format helpers", () => {
  it("pluralises relative times", () => {
    expect(relative(new Date(Date.now() - 60_000))).toBe("1 minute ago");
    expect(relative(new Date(Date.now() - 3 * 3600_000))).toBe("3 hours ago");
    expect(relative(new Date(Date.now() - 30 * 3600_000))).toBe("yesterday");
  });
  it("plural()", () => {
    expect(plural(1, "campaign")).toBe("1 campaign");
    expect(plural(2, "campaign")).toBe("2 campaigns");
  });
  it("shows times in Dutch time, not server UTC", () => {
    expect(dateTime("2026-07-01T10:00:00Z")).toContain("12:00");
  });
});

describe("email templates", () => {
  it("include the company details and a hidden preheader", () => {
    const m = templates.verifyEmail({ url: "https://trackboost.nl/verify-email?token=x" });
    expect(m.html).toContain("Blender Den Haag B.V.");
    expect(m.html).toContain("display:none");
    expect(m.text).toContain("KvK");
  });
  it("escape user text in team notifications", () => {
    const m = templates.staffContactMessage({ name: "<b>x</b>", email: "a@b.nl", subject: "Hi", message: "<script>", url: "https://x" });
    expect(m.html).not.toContain("<script>");
  });
});

describe("round 2 email texts", () => {
  it("explain what happens after a rejection", () => {
    const m = templates.campaignStatus({ campaign: "X", reference: "TB-1", status: "Rejected", url: "https://x" });
    expect(m.text).toContain("refunded in full");
  });
  it("name the campaign in the payment confirmation", () => {
    const m = templates.paymentConfirmed({ reference: "ORD-1", amount: "€79", packageName: "GROWTH", url: "https://x", testMode: true, campaign: "Summer" });
    expect(m.text).toContain('"Summer"');
    expect(m.text).toContain("TEST MODE");
  });
  it("warn about password changes", () => {
    expect(templates.passwordChanged({ url: "https://x/forgot-password" }).subject).toBe("Your password was changed");
  });
});
