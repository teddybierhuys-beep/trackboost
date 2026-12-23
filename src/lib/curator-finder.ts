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

/**
 * Style, mood and season words worth searching for. Found in the campaign's own answers
 * (title, ideal audience, goals), so artists don't have to answer extra questions.
 * Key = word or phrase in their text, value = what we search for.
 */
const THEME_WORDS: Record<string, string[]> = {
  winter: ["winter"], christmas: ["christmas"], xmas: ["christmas"], kerst: ["christmas"], holiday: ["holiday"],
  summer: ["summer"], zomer: ["summer"], spring: ["spring"], autumn: ["autumn"], herfst: ["autumn"],
  chill: ["chill"], relaxed: ["chill"], rustig: ["chill"], calm: ["chill"], dreamy: ["dreamy"], "dream pop": ["dream pop"],
  upbeat: ["upbeat"], happy: ["feel good"], vrolijk: ["feel good"], "feel good": ["feel good"], uplifting: ["uplifting"],
  sad: ["sad songs"], melancholic: ["melancholic"], romantic: ["romantic"], "love songs": ["love songs"],
  energetic: ["energetic"], party: ["party"], dancefloor: ["dance"], dansbaar: ["dance"], danceable: ["dance"],
  acoustic: ["acoustic"], akoestisch: ["acoustic"], piano: ["piano"], melodic: ["melodic"], deep: ["deep"],
  "nu disco": ["nu disco"], disco: ["disco"], "melodic house": ["melodic house"], "deep house": ["deep house"],
  "indie pop": ["indie pop"], "synth pop": ["synthpop"], synthpop: ["synthpop"], "dance pop": ["dance pop"],
  "late night": ["late night"], "road trip": ["road trip"], night: ["late night"], driving: ["driving"],
  focus: ["focus"], lounge: ["lounge"], cozy: ["cozy"], cosy: ["cozy"], gezellig: ["cozy"],
};
/** Theme searches from free text, most specific first (max 4 to keep the number of searches small). */
export function themeTerms(text: string): string[] {
  const t = ` ${text.toLowerCase().replace(/[^a-z]+/g, " ")} `;
  const keys = Object.keys(THEME_WORDS).sort((x, y) => y.length - x.length);
  const out: string[] = [];
  for (const k of keys) {
    if (!t.includes(` ${k} `)) continue;
    // "disco" adds nothing once "nu disco" is in.
    for (const v of THEME_WORDS[k]) if (!out.some((o) => o.includes(v))) out.push(v);
  }
  return out.slice(0, 4);
}

/** Neighbouring styles, searched in a second round when the first one finds too few curators. */
const RELATED: Record<string, string[]> = {
  Pop: ["indie pop", "dance pop", "synthpop", "feel good"], Indie: ["indie pop", "alternative", "indie rock", "bedroom pop"],
  Alternative: ["indie", "alt rock", "indie rock"], Dance: ["house", "nu disco", "edm"], House: ["deep house", "melodic house", "nu disco"],
  Electronic: ["chill electronic", "synthwave", "downtempo"], Techno: ["melodic techno", "electronic"], "Hip-Hop": ["rap", "trap", "boom bap"],
  Trap: ["rap", "hip hop"], "R&B": ["soul", "neo soul", "rnb"], Soul: ["r&b", "neo soul", "funk"], Funk: ["soul", "disco", "nu disco"],
  Rock: ["indie rock", "alternative rock"], Metal: ["metalcore", "hard rock"], Punk: ["pop punk", "indie rock"],
  "Singer-Songwriter": ["acoustic", "folk", "indie folk"], Folk: ["acoustic", "indie folk", "singer songwriter"],
  "Lo-fi": ["chill beats", "chillhop"], Jazz: ["nu jazz", "jazz hop"], Latin: ["reggaeton", "latin pop"], Reggaeton: ["latin", "urbano"],
  Afrobeats: ["afropop", "amapiano"], Country: ["americana", "country pop"], Ambient: ["chill", "downtempo"], Classical: ["neoclassical", "piano"],
  "Drum & Bass": ["liquid dnb", "jungle"], "K-Pop": ["kpop", "asian pop"], Reggae: ["dancehall", "roots"], World: ["global", "folk"],
  Gospel: ["christian", "worship"], Blues: ["blues rock", "soul"], Other: ["indie", "pop", "chill"],
};
export function relatedTerms(genre: string): string[] {
  return RELATED[genre] ?? ["indie", "new music"];
}

/** Second-round searches: related styles and mood words, each combined with "submissions" or a playlist word. */
export function buildRelatedQueries(genre: string, context = "", already: string[] = []): string[] {
  const q: string[] = [];
  for (const r of relatedTerms(genre)) q.push(`${r} submissions`, `${r} new music`, `new ${r}`);
  for (const t of themeTerms(context)) for (const r of relatedTerms(genre).slice(0, 2)) q.push(`${t} ${r}`);
  q.push("music submissions", "submit music playlist", "unsigned artists", "underground artists", "fresh finds");
  const seen = new Set(already);
  return [...new Set(q)].filter((x) => !seen.has(x)).slice(0, 25);
}

/**
 * The searches to run for a campaign. Broad on purpose: most playlists have no email or don't
 * invite submissions, so we need a few hundred playlists to find a couple of dozen curators.
 */
export function buildQueries(genre: string, countries: string[], extra: string[] = [], context = ""): string[] {
  const terms = genreTerms(genre).slice(0, 2);
  const g = terms[0] ?? "";
  const words = extra.map((w) => w.trim().toLowerCase()).filter(Boolean).slice(0, 4);
  const q: string[] = [];
  for (const w of words) q.push(`${w} submissions`, w);
  for (const t of themeTerms(context)) q.push(`${t} submissions`, `${t} ${g || "songs"}`.trim(), `${t} playlist`);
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
  ctx: { genre: string; countries: string[]; extra?: string[]; context?: string; related?: string[] },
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
  const gTerms = [...genreTerms(ctx.genre), ...(ctx.extra ?? []).map((w) => w.toLowerCase()), ...themeTerms(ctx.context ?? "")].filter(Boolean);
  const genreHit = gTerms.find((t) => has(text, t));
  const relatedHit = !genreHit && (ctx.related ?? []).find((t) => has(text, t));
  if (genreHit) { score += 40; reasons.push(`fits: ${genreHit}`); }
  else if (relatedHit) { score += 30; reasons.push(`related style: ${relatedHit}`); }
  const matchedCountries = ctx.countries.filter((c) => (COUNTRY_WORDS[c] ?? []).some((w) => has(text, w)));
  if (matchedCountries.length) { score += 15; reasons.push(`country: ${matchedCountries.join(", ")}`); }
  if (has(text, "submissions") || has(text, "submit") || has(text, "send your")) { score += 15; reasons.push("asks for submissions"); }
  const f = p.followers;
  if (f === null) score += 5;
  else if (f < 100) { score += 2; reasons.push(`${f} followers (very small)`); }
  else if (f <= 100_000) { score += 20; reasons.push(`${f.toLocaleString("en")} followers`); }
  else { score += 10; reasons.push(`${f.toLocaleString("en")} followers (large, competitive)`); }
  const wanted = `${ctx.context ?? ""} ${(ctx.extra ?? []).join(" ")}`;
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
