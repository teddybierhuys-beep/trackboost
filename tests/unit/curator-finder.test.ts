import { describe, expect, it } from "vitest";
import { buildQueries, cleanDescription, evaluatePlaylist } from "@/lib/curator-finder";

const base = { id: "x", name: "Indie Nederland", url: "", ownerId: "someone", ownerName: "Curator", tracks: 50, followers: 2000 };
const ctx = { genre: "Indie", countries: ["NL"] };

describe("curator finder rules", () => {
  it("accepts a curator who publishes an email and asks for submissions", () => {
    const r = evaluatePlaylist({ ...base, description: "Fresh indie. Submissions: hi@curator.nl" }, ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.candidate.email).toBe("hi@curator.nl");
      expect(r.candidate.matchedCountries).toEqual(["NL"]);
      expect(r.candidate.score).toBeGreaterThan(70);
    }
  });
  it("never accepts paid placement", () => {
    for (const d of ["Submit: a@b.nl, small fee per song", "Submit via SubmitHub a@b.nl", "Send music a@b.nl €5"]) {
      const r = evaluatePlaylist({ ...base, description: d }, ctx);
      expect(r.ok).toBe(false);
    }
  });
  it("skips playlists without an email or without an invitation", () => {
    expect(evaluatePlaylist({ ...base, description: "Best indie songs" }, ctx).ok).toBe(false);
    expect(evaluatePlaylist({ ...base, description: "by a@b.nl" }, ctx).ok).toBe(false);
  });
  it("skips Spotify's own editorial playlists", () => {
    expect(evaluatePlaylist({ ...base, ownerId: "spotify", description: "Submissions a@b.nl" }, ctx).ok).toBe(false);
  });
  it("decodes Spotify's HTML descriptions", () => {
    expect(cleanDescription('Submit &#x2F; contact: <a href="mailto:x@y.nl">x@y.nl</a> &amp; more')).toBe("Submit / contact: x@y.nl & more");
  });
  it("builds a small set of searches with country words and extra words", () => {
    const q = buildQueries("Dance", ["NL", "DE"], ["nu disco"]);
    expect(q).toContain("nu disco submissions");
    expect(q).toContain("dance nederland");
    expect(q).toContain("dance deutschland");
    expect(q.length).toBeLessThanOrEqual(30);
    expect(buildQueries("Other", [], []).length).toBeGreaterThan(3);
    expect(buildQueries("Pop", ["NL"], [], "Winter Love")).toContain("winter submissions");
  });
});

describe("style words from the campaign's own answers", () => {
  it("picks mood and season words from title, audience and goals", async () => {
    const { themeTerms } = await import("@/lib/curator-finder");
    expect(themeTerms("Winter Love. Fans of dreamy nu disco who like cosy evenings")).toEqual(expect.arrayContaining(["winter", "dreamy", "nu disco", "cozy"]));
    expect(themeTerms("Reach new listeners")).toEqual([]);
  });
});

describe("second search round", () => {
  it("uses related styles and skips searches that already ran", async () => {
    const { buildRelatedQueries, buildQueries, evaluatePlaylist } = await import("@/lib/curator-finder");
    const first = buildQueries("Pop", ["NL"], [], "Winter Love");
    const second = buildRelatedQueries("Pop", "Winter Love", first);
    expect(second).toContain("indie pop submissions");
    expect(second.some((q) => first.includes(q))).toBe(false);
    expect(buildRelatedQueries("Other").length).toBeGreaterThan(5);
    // A related style counts as a fit, a bit less than the genre itself.
    const p = { id: "x", name: "Synthpop Finds", url: "", ownerId: "o", ownerName: "C", tracks: 40, followers: 900, description: "Submissions: a@b.nl" };
    const r = evaluatePlaylist(p, { genre: "Pop", countries: [], related: ["synthpop"] });
    expect(r.ok && r.candidate.reasons.join(" ")).toContain("related style: synthpop");
  });
});
