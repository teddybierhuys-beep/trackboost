/**
 * Pure rules for finding curators on Spotify (no network, so they can be unit tested).
 * Same rules as the Playlist Finder on the laptop:
 *  - only playlists whose description publishes an email AND invites submissions/contact,
 *  - never playlists that ask for money (paid placement) or Spotify's own editorial lists,
 *  - a match score that explains itself.
 */

/** Spotify search words per country: local language words that appear in playlist names. */
export const COUNTRY_WORDS: Record<string, string[]> = {
  NL: ["nederland", "nederlands", "dutch", "holland"], BE: ["belgie", "belgium", "vlaams"],
  DE: ["deutschland", "deutsch", "german"], AT: ["osterreich", "austria", "wien"], CH: ["schweiz", "suisse", "swiss"],
  FR: ["france", "francais", "french"], ES: ["espana", "spain", "espanol"], IT: ["italia", "italiano", "italian"],
  PT: ["portugal", "portugues"], BR: ["brasil", "brasileiro"], MX: ["mexico", "mexicano"], AR: ["argentina"],
  CO: ["colombia"], US: ["usa", "american"], CA: ["canada", "canadian"], GB: ["uk", "british", "london"],
  IE: ["ireland", "irish"], SE: ["sverige", "svensk", "swedish"], NO: ["norge", "norsk", "norwegian"],
  DK: ["danmark", "dansk", "danish"], FI: ["suomi", "finland", "finnish"], PL: ["polska", "polish"],
  CZ: ["cesko", "czech"], GR: ["greece", "greek"], TR: ["turkiye", "turkish"], ZA: ["south africa", "mzansi"],
  NG: ["nigeria", "naija"], AU: ["australia", "aussie"], NZ: ["new zealand", "kiwi"], JP: ["japan", "japanese"],
  KR: ["korea", "korean"], IN: ["india", "indian", "desi"], ID: ["indonesia"], PH: ["philippines", "pinoy"],
};

/** TrackBoost genre → words used in playlist names. */
export function genreTerms(genre: string): string[] {
  const map: Record<string, string[]> = {
    "Hip-Hop": ["hip hop", "hiphop", "rap"], "R&B": ["r&b", "rnb"], "Drum & Bass": ["drum and bass", "dnb"],
    "Singer-Songwriter": ["singer songwriter", "acoustic"], "Lo-fi": ["lofi", "lo-fi"], Electronic: ["electronic", "electro"],
    Dance: ["dance", "dance pop"], House: ["house", "deep house"], Other: [],
  };
  return map[genre] ?? [genre.toLowerCase()];
}

/** Season/theme words in a track title that are worth searching for (e.g. "Winter Love" → winter). */
const THEME_WORDS: Record<string, string[]> = {
  winter: ["winter"], christmas: ["christmas"], xmas: ["christmas"], kerst: ["christmas", "kerst"], holiday: ["holiday", "christmas"],
  summer: ["summer"], zomer: ["summer", "zomer"], spring: ["spring"], autumn: ["autumn"], fall: ["autumn"], love: ["love songs"],
  night: ["late night"], rain: ["rainy day"], road: ["road trip"], chill: ["chill"],
};
export function themeTerms(title: string): string[] {
  const words = title.toLowerCase().split(/[^a-z]+/);
  return [...new Set(words.flatMap((w) => THEME_WORDS[w] ?? []))];
}

/**
 * The searches to run for a campaign. Broad on purpose: most playlists have no email or don't
 * invite submissions, so we need a few hundred playlists to find a couple of dozen curators.
 */
export function buildQueries(genre: string, countries: string[], extra: string[] = [], title = ""): string[] {
  const terms = genreTerms(genre).slice(0, 2);
  const g = terms[0] ?? "";
  const words = extra.map((w) => w.trim().toLowerCase()).filter(Boolean).slice(0, 4);
  const q: string[] = [];
  for (const w of words) q.push(`${w} submissions`, w);
  for (const t of themeTerms(title)) q.push(`${t} submissions`, `${t} ${g || "songs"}`.trim(), `${t} playlist`);
  if (g) q.push(`${g} submissions`, `${g} submit`, `${g} new music`, `new ${g}`);
  if (terms[1]) q.push(`${terms[1]} submissions`);
  for (const c of countries.slice(0, 6)) {
    const local = COUNTRY_WORDS[c]?.[0];
    if (!local) continue;
    if (g) q.push(`${g} ${local}`);
    q.push(`${local} submissions`, `new music ${local}`);
  }
  // General curator searches, useful for every genre (and the only ones for "Other").
  q.push("playlist submissions", "submit your music", "independent artists", "new music friday submissions", "indie artists submit");
  return [...new Set(q)].slice(0, 30);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };
/** Spotify descriptions contain HTML links and escaped characters; turn them into plain text. */
export function cleanDescription(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&([a-z#0-9]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const has = (text: string, term: string) => new RegExp(`(?:^|[^a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[^a-z]|$)`, "i").test(text);

const INVITE_TERMS = ["submit", "submission", "submissions", "submit your", "send your", "send me", "send us", "demo", "demos",
  "contact", "inquiries", "enquiries", "email", "e-mail", "mail", "inzendingen", "insturen", "einsenden", "einreichen", "envia", "features"];
/** Signs that a curator charges money or uses a paid submission platform. Never pitch these. */
export const PAID_TERMS = ["paid", "pay", "payment", "price", "fee", "fees", "buy", "guaranteed", "guarantee", "promo package",
  "promotion service", "submithub", "groover", "playlistpush", "daily playlists", "betaald", "kosten"];
const MISMATCH = ["sleep", "meditation", "kids", "workout", "study", "white noise"];

export type Candidate = {
  playlistId: string;
  playlistName: string;
  playlistUrl: string;
  curatorName: string;
  email: string;
  followers: number | null;
  description: string;
  score: number;
  reasons: string[];
  matchedCountries: string[];
};
export type Rejected = { playlistName: string; reason: string };

export function evaluatePlaylist(
  p: { id: string; name: string; description: string; url: string; ownerId: string; ownerName: string; tracks: number | null; followers: number | null },
  ctx: { genre: string; countries: string[]; extra?: string[]; title?: string },
): { ok: true; candidate: Candidate } | { ok: false; rejected: Rejected } {
  const desc = cleanDescription(p.description);
  const text = `${p.name} ${desc}`.toLowerCase();
  const reject = (reason: string) => ({ ok: false as const, rejected: { playlistName: p.name, reason } });

  if (p.ownerId.toLowerCase() === "spotify") return reject("Spotify editorial playlist (pitch via Spotify for Artists)");
  const emails = [...new Set((desc.match(EMAIL_RE) ?? []).map((e) => e.toLowerCase().replace(/[.,;:)]+$/, "")))];
  if (emails.length === 0) return reject("no email address in the description");
  if (PAID_TERMS.some((t) => has(text, t)) || /[$€£]/.test(desc)) return reject("mentions payment: possible paid placement, never pitched");
  if (!INVITE_TERMS.some((t) => has(text, t))) return reject("doesn't invite submissions");

  const reasons: string[] = [];
  let score = 0;
  const gTerms = [...genreTerms(ctx.genre), ...(ctx.extra ?? []).map((w) => w.toLowerCase()), ...themeTerms(ctx.title ?? "")].filter(Boolean);
  const genreHit = gTerms.find((t) => has(text, t));
  if (genreHit) { score += 40; reasons.push(`fits: ${genreHit}`); }
  const matchedCountries = ctx.countries.filter((c) => (COUNTRY_WORDS[c] ?? []).some((w) => has(text, w)));
  if (matchedCountries.length) { score += 15; reasons.push(`country: ${matchedCountries.join(", ")}`); }
  if (has(text, "submissions") || has(text, "submit") || has(text, "send your")) { score += 15; reasons.push("asks for submissions"); }
  const f = p.followers;
  if (f === null) score += 5;
  else if (f < 100) { score += 2; reasons.push(`${f} followers (very small)`); }
  else if (f <= 100_000) { score += 20; reasons.push(`${f.toLocaleString("en")} followers`); }
  else { score += 10; reasons.push(`${f.toLocaleString("en")} followers (large, competitive)`); }
  const wanted = `${ctx.title ?? ""} ${(ctx.extra ?? []).join(" ")}`;
  if (MISMATCH.some((t) => has(text, t) && !has(wanted, t))) { score -= 25; reasons.push("theme may not fit"); }
  if (p.tracks !== null && p.tracks > 1000) { score -= 10; reasons.push(`${p.tracks} tracks (dumping ground)`); }

  return {
    ok: true,
    candidate: {
      playlistId: p.id,
      playlistName: p.name.slice(0, 200) || "Playlist",
      playlistUrl: `https://open.spotify.com/playlist/${p.id}`,
      curatorName: (p.ownerName || p.name || "Curator").slice(0, 120),
      email: emails[0],
      followers: f,
      description: desc.slice(0, 400),
      score: Math.max(0, Math.min(100, score)),
      reasons,
      matchedCountries,
    },
  };
}
