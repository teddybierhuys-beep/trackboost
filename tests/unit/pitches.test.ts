import { describe, expect, it } from "vitest";
import { curatorMatches, defaultPitch, parseCuratorCsv, renderPitch, spotifyTrackId } from "@/lib/pitch-text";

describe("curator pitches", () => {
  it("extracts Spotify track IDs", () => {
    expect(spotifyTrackId("https://open.spotify.com/intl-nl/track/09LkHm0LtyYjf6pTaqvk6q?si=abc")).toBe("09LkHm0LtyYjf6pTaqvk6q");
    expect(spotifyTrackId("https://open.spotify.com/album/09LkHm0LtyYjf6pTaqvk6q")).toBeNull();
  });

  it("writes an honest pitch with an opt-out line", () => {
    const { subject, body } = defaultPitch({ curatorName: "Sam", playlistName: "Indie NL", trackTitle: "Summer Days", artistName: "Air Sky Music", genre: "Dance", spotifyTrackUrl: "https://open.spotify.com/track/09LkHm0LtyYjf6pTaqvk6q" });
    expect(subject).toContain("Summer Days");
    expect(body).toContain("No payment is involved");
    expect(body).not.toMatch(/guarantee/i);
    const { text, html } = renderPitch(body + "\n<script>x</script>");
    expect(text).toContain('Reply "stop"');
    expect(html).not.toContain("<script>");
    expect(html).toContain('<a href="https://open.spotify.com/track/09LkHm0LtyYjf6pTaqvk6q"');
  });

  it("matches on genre and country, empty meaning any", () => {
    const c = { genre: "Indie", targetCountries: ["NL", "BE"] };
    expect(curatorMatches({ genres: [], countries: [] }, c)).toBe(true);
    expect(curatorMatches({ genres: ["Indie"], countries: ["BE"] }, c)).toBe(true);
    expect(curatorMatches({ genres: ["Techno"], countries: [] }, c)).toBe(false);
    expect(curatorMatches({ genres: [], countries: ["DE"] }, c)).toBe(false);
  });

  it("imports the Playlist Finder CSV and skips unusable rows", () => {
    const csv = [
      "\uFEFFmatchscore_pct;playlist;link;curator;curator_link;volgers;aantal_nummers;email;instagram;website;waarom;waarschuwing;gevonden_via;beschrijving;beoordeling;notities",
      '82;Disco House 2026;https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9W;DJ Sam;x;"1.234";50;sam@example.com;;;;;q;"Send demos; email me";;',
      "70;No Mail;https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9X;Pat;x;10;5;;;;;;q;desc;;",
      "65;Paid;https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9Y;Lee;x;10;5;lee@example.com;;;;betaalde inzending;q;desc;;",
      "60;Dup;https://open.spotify.com/playlist/37i9dQZF1DXa8NOEUWPn9Z;Sam2;x;10;5;SAM@example.com;;;;;q;desc;;",
    ].join("\n");
    const { rows, skipped } = parseCuratorCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "DJ Sam", email: "sam@example.com", playlistName: "Disco House 2026", followers: 1234 });
    expect(rows[0].submissionSource).toContain("Send demos; email me");
    expect(skipped.map((s) => s.reason)).toEqual(["no email address", "flagged as paid submission", "duplicate email in file"]);
  });
});

describe("pitch names from Spotify", () => {
  it("swaps title, artist and signature in an unsent draft but keeps manual edits", async () => {
    const { renamePitch } = await import("@/lib/pitch-text");
    const draft = {
      subject: 'Submission for Indie NL: "Winterlove" by senna',
      body: 'Hi Sam,\n\nI\'d like to share "Winterlove" by senna (Pop) for your consideration.\nMy own extra line.\n\nBest regards,\nsenna\nTrackBoost, on behalf of senna',
    };
    const r = renamePitch(draft, { title: "Winterlove", artist: "senna" }, { title: "Winter Love", artist: "AirSky Music" });
    expect(r?.subject).toBe('Submission for Indie NL: "Winter Love" by AirSky Music');
    expect(r?.body).toContain('"Winter Love" by AirSky Music (Pop)');
    expect(r?.body).toContain("My own extra line.");
    expect(r?.body).toMatch(/Best regards,\nAirSky Music\n\(sent via TrackBoost\)$/);
    expect(r?.body).not.toContain("senna");
    expect(renamePitch(r!, { title: "Winterlove", artist: "senna" }, { title: "Winter Love", artist: "AirSky Music" })).toBeNull();
  });
});

describe("pitch details", () => {
  it("mentions mood words and an upcoming release date", async () => {
    const { defaultPitch } = await import("@/lib/pitch-text");
    const { body } = defaultPitch({ curatorName: "Sam", playlistName: "Cosy Winter", trackTitle: "Winter Love", artistName: "AirSky Music", genre: "Pop", spotifyTrackUrl: "https://open.spotify.com/track/6bjoowMeRYgtlMGIaLq545", style: ["winter"], releaseDate: "2027-01-08" });
    expect(body).toContain("(winter, Pop)");
    expect(body).toContain("It comes out on Friday 8 January.");
    expect(body).toContain("No payment is involved");
  });
});
