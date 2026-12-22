import { describe, expect, it } from "vitest";
import { campaignSchema, contactSchema, metricSchema, profileSchema, registerSchema, SPOTIFY_TRACK_RE } from "@/lib/validation";

const validCampaign = {
  packageId: "3f1c2b8e-1d2a-4f6b-9c1e-2b3a4c5d6e7f",
  name: "Midnight Drive",
  artistName: "Nova Lane",
  spotifyTrackUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
  genre: "Indie",
  targetCountries: ["NL", "DE"],
  audienceDescription: "Indie listeners aged 18–30 who like dreamy guitar pop.",
  goals: "Grow my audience in the Netherlands and Germany before the EP.",
};

describe("campaign validation", () => {
  it("accepts a complete campaign", () => {
    expect(campaignSchema.safeParse(validCampaign).success).toBe(true);
  });
  it.each([
    "https://open.spotify.com/album/4uLU6hMCjMI75M1A2tKUQC",
    "https://open.spotify.com.evil.example/track/4uLU6hMCjMI75M1A2tKUQC",
    "https://evil.example/open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
    "https://open.spotify.com/track/short",
    "javascript:alert(1)",
  ])("rejects non-track Spotify URL %s", (url) => {
    expect(campaignSchema.safeParse({ ...validCampaign, spotifyTrackUrl: url }).success).toBe(false);
  });
  it("accepts intl and query-string track links", () => {
    expect(SPOTIFY_TRACK_RE.test("https://open.spotify.com/intl-nl/track/4uLU6hMCjMI75M1A2tKUQC?si=abc")).toBe(true);
  });
  it("requires at least one known country and at most 15", () => {
    expect(campaignSchema.safeParse({ ...validCampaign, targetCountries: [] }).success).toBe(false);
    expect(campaignSchema.safeParse({ ...validCampaign, targetCountries: ["XX"] }).success).toBe(false);
  });
  it("rejects unknown genres", () => {
    expect(campaignSchema.safeParse({ ...validCampaign, genre: "Polka-step" }).success).toBe(false);
  });
});

describe("registration validation", () => {
  const base = { artistName: "Nova", email: "Nova@Example.com ", password: "longpassword1", confirmPassword: "longpassword1", acceptTerms: "on" };
  it("normalises the email", () => {
    const r = registerSchema.safeParse(base);
    expect(r.success && r.data.email).toBe("nova@example.com");
  });
  it("requires matching, strong passwords and accepted terms", () => {
    expect(registerSchema.safeParse({ ...base, confirmPassword: "different1234" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "short1", confirmPassword: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "onlyletterslong", confirmPassword: "onlyletterslong" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, acceptTerms: undefined }).success).toBe(false);
  });
});

describe("profile validation", () => {
  it("turns empty optional fields into null and checks social URLs", () => {
    const r = profileSchema.safeParse({ artistName: "Nova", country: "", genre: "", spotifyUrl: "", instagramUrl: "", tiktokUrl: "", bio: "" });
    expect(r.success && r.data.spotifyUrl).toBe(null);
    expect(profileSchema.safeParse({ artistName: "Nova", country: "", genre: "", spotifyUrl: "", instagramUrl: "https://evil.com/x", tiktokUrl: "", bio: "" }).success).toBe(false);
  });
});

describe("metric validation", () => {
  const base = { periodStart: "2026-01-01", periodEnd: "2026-01-07", impressions: "10,000", clicks: "250", adSpend: "49,90", spotifyProfileVisits: "", source: "ad_platform", sourceDetail: "Meta Ads Manager export" };
  it("parses numbers and euros to cents", () => {
    const r = metricSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.impressions).toBe(10000);
      expect(r.data.adSpend).toBe(4990);
      expect(r.data.spotifyProfileVisits).toBe(null);
    }
  });
  it("rejects clicks above impressions, reversed periods, empty rows and missing sources", () => {
    expect(metricSchema.safeParse({ ...base, clicks: "20000" }).success).toBe(false);
    expect(metricSchema.safeParse({ ...base, periodEnd: "2025-12-01" }).success).toBe(false);
    expect(metricSchema.safeParse({ ...base, impressions: "", clicks: "", adSpend: "" }).success).toBe(false);
    expect(metricSchema.safeParse({ ...base, sourceDetail: "" }).success).toBe(false);
    expect(metricSchema.safeParse({ ...base, impressions: "-5" }).success).toBe(false);
  });
});

describe("contact validation", () => {
  it("rejects filled honeypot and short messages", () => {
    const ok = { name: "Sam", email: "sam@example.com", subject: "Hello", message: "I would like to know more about Growth.", website: "" };
    expect(contactSchema.safeParse(ok).success).toBe(true);
    expect(contactSchema.safeParse({ ...ok, message: "hi" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...ok, website: "spam.com" }).success).toBe(false);
  });
});
