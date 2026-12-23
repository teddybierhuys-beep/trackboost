/**
 * Pure helpers for curator pitch emails (no database), so they can be unit tested.
 * Rules: only curators who publicly invite submissions, no payment, no promised
 * placement, a clear way to opt out.
 */
import { esc } from "./email/templates";

/** Extracts the 22-character Spotify track ID from a track link, or null. */
export function spotifyTrackId(url: string): string | null {
  const m = /open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/([A-Za-z0-9]{22})/.exec(url);
  return m ? m[1] : null;
}

export type PitchInput = {
  curatorName: string;
  playlistName: string;
  trackTitle: string;
  artistName: string;
  genre: string;
  spotifyTrackUrl: string;
  /** Mood/style words from the campaign (e.g. "dreamy, winter"); shown next to the genre. */
  style?: string[];
  /** Upcoming release date (YYYY-MM-DD), mentioned when it is still in the future. */
  releaseDate?: string | null;
};

export const OPT_OUT_LINE =
  "You're receiving this because your playlist publicly invites submissions. Reply \"stop\" and we won't email you again.";

export function defaultPitch(p: PitchInput): { subject: string; body: string } {
  const subject = `Submission for ${p.playlistName}: "${p.trackTitle}" by ${p.artistName}`;
  const body = [
    `Hi ${p.curatorName},`,
    "",
    `I came across your playlist "${p.playlistName}" and saw that you welcome submissions. I'd like to share "${p.trackTitle}" by ${p.artistName} (${[...(p.style ?? []), p.genre].join(", ")}) for your consideration:`,
    p.spotifyTrackUrl,
    ...(p.releaseDate ? ["", `It comes out on ${new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${p.releaseDate}T12:00:00Z`))}.`] : []),
    "",
    "No payment is involved and there is no expectation of a placement. If it isn't a fit, no reply is needed.",
    "",
    "Thank you for your time and for supporting independent music.",
    "",
    ...signature(p.artistName),
  ].join("\n");
  return { subject, body };
}

/** Signed with the artist name as it appears on Spotify; TrackBoost sends it for them. */
export function signature(artistName: string): string[] {
  return ["Best regards,", artistName, "(sent via TrackBoost)"];
}

/**
 * Puts the right title and artist into a draft that was written with other names, keeping
 * any manual changes elsewhere in the text. Returns null when nothing changes.
 */
export function renamePitch(
  draft: { subject: string; body: string },
  from: { title: string; artist: string },
  to: { title: string; artist: string },
): { subject: string; body: string } | null {
  const swap = (t: string) =>
    t
      .split(`"${from.title}" by ${from.artist}`).join(`"${to.title}" by ${to.artist}`)
      // Old signature: "Best regards," + sender (account name) + "TrackBoost, on behalf of …".
      .replace(/Best regards,\n[^\n]*\nTrackBoost, on behalf of [^\n]*/, signature(to.artist).join("\n"))
      .replace(/Best regards,\n[^\n]*\n\(sent via TrackBoost\)/, signature(to.artist).join("\n"));
  const subject = swap(draft.subject);
  const body = swap(draft.body);
  return subject === draft.subject && body === draft.body ? null : { subject, body };
}

/** Plain text + opt-out footer, and a simple HTML version with clickable links. */
export function renderPitch(body: string): { text: string; html: string } {
  const text = `${body.trim()}\n\n--\n${OPT_OUT_LINE}`;
  const linkify = (line: string) =>
    esc(line).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#5b3fd6">${u}</a>`);
  const paras = body
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.55">${p.split("\n").map(linkify).join("<br>")}</p>`)
    .join("");
  const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;color:#1d1b22">${paras}<p style="margin:24px 0 0;font-size:12px;color:#77727f">${esc(OPT_OUT_LINE)}</p></body></html>`;
  return { text, html };
}

/** A curator fits a campaign when genre and country overlap (an empty list means "any"). */
export function curatorMatches(
  curator: { genres: string[]; countries: string[] },
  campaign: { genre: string; targetCountries: string[] },
): boolean {
  const genreOk = curator.genres.length === 0 || curator.genres.includes(campaign.genre);
  const countryOk = curator.countries.length === 0 || curator.countries.some((c) => campaign.targetCountries.includes(c));
  return genreOk && countryOk;
}

/* ------------------------------------------------------------ CSV import */

export type CsvCurator = {
  name: string;
  email: string;
  playlistName: string;
  playlistUrl: string;
  followers: number | null;
  submissionSource: string;
};
export type CsvResult = { rows: CsvCurator[]; skipped: { line: number; reason: string }[] };

/** Splits one CSV line (comma or semicolon) with support for "quoted; fields". */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLAYLIST_RE = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?playlist\/[A-Za-z0-9]{22}/;
const PAID_RE = /betaal|betaald|paid|fee|submithub|groover|price|kosten/i;

/**
 * Reads the Playlist Finder export (playlists.csv; columns playlist, link,
 * curator, volgers, email, waarschuwing, beschrijving…) or an English CSV with
 * name, email, playlist, playlist_url, followers. Rows without an email, with
 * a non-Spotify playlist link or flagged as paid are skipped, with a reason.
 */
export function parseCuratorCsv(input: string): CsvResult {
  const lines = input.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { rows: [], skipped: [{ line: 1, reason: "No data rows found." }] };
  const sep = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const head = splitLine(lines[0], sep).map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iName = col("curator", "name", "curator_name");
  const iEmail = col("email", "e-mail");
  const iPlaylist = col("playlist", "playlist_name");
  const iUrl = col("link", "playlist_url", "url");
  const iFollowers = col("volgers", "followers");
  const iWarn = col("waarschuwing", "warning");
  const iDesc = col("beschrijving", "description", "submission_source");
  const rows: CsvCurator[] = [];
  const skipped: CsvResult["skipped"] = [];
  if (iEmail < 0 || iUrl < 0) return { rows, skipped: [{ line: 1, reason: "The file needs an email column and a playlist link column." }] };

  const seen = new Set<string>();
  lines.slice(1).forEach((line, idx) => {
    const n = idx + 2;
    const f = splitLine(line, sep);
    const get = (i: number) => (i >= 0 ? f[i] ?? "" : "");
    // The Finder may list several addresses; take the first.
    const email = get(iEmail).split(/[\s,]+/)[0]?.toLowerCase() ?? "";
    const url = get(iUrl);
    if (!EMAIL_RE.test(email)) return skipped.push({ line: n, reason: "no email address" });
    if (!PLAYLIST_RE.test(url)) return skipped.push({ line: n, reason: "not a Spotify playlist link" });
    if (PAID_RE.test(get(iWarn))) return skipped.push({ line: n, reason: "flagged as paid submission" });
    if (seen.has(email)) return skipped.push({ line: n, reason: "duplicate email in file" });
    seen.add(email);
    const followers = Number.parseInt(get(iFollowers).replace(/[^\d]/g, ""), 10);
    const desc = get(iDesc).slice(0, 300);
    rows.push({
      name: (get(iName) || get(iPlaylist) || "Curator").slice(0, 120),
      email,
      playlistName: (get(iPlaylist) || "Playlist").slice(0, 200),
      playlistUrl: url.slice(0, 300),
      followers: Number.isFinite(followers) ? followers : null,
      submissionSource: desc ? `Playlist description: ${desc}` : "Email address published on the playlist",
    });
  });
  return { rows, skipped };
}
