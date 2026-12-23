import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, curators, type Campaign } from "@/db/schema";
import { addTimelineEntry } from "@/lib/campaigns";
import { buildQueries, buildRelatedQueries, evaluatePlaylist, relatedTerms, type Candidate } from "@/lib/curator-finder";
import { isPitchable, pitchCount, prepareCampaignPitches } from "@/lib/pitches";
import { playlistDetails, searchPlaylists, spotifyConfigured, SpotifyError, type SpotifyPlaylist } from "@/lib/spotify";
import { curatorSchema } from "@/lib/validation";


/** Searches Spotify for playlists whose curators publicly invite submissions by email (skips curators already in the list). */
/** How many fitting curators we aim for per campaign. */
export const CURATOR_TARGET = 25;

export type SearchResult = SearchResultBase & { stoppedBy?: "time" | "spotify-limit"; rounds: number };
type SearchResultBase = { checked: number; candidates: Candidate[]; queries: string[]; rejected: Record<string, number> };

/**
 * Searches Spotify for playlists whose curators publicly invite submissions by email (skips curators
 * already in the list). Keeps going in extra rounds (related styles, deeper result pages) until it has
 * `target` new curators, runs out of searches, runs out of time or hits Spotify's limit. What was found
 * before a limit is always kept.
 */
export async function searchCurators(
  c: Pick<Campaign, "genre" | "targetCountries" | "name" | "audienceDescription" | "goals">,
  extra: string[] = [],
  max = 40,
  target = CURATOR_TARGET,
): Promise<SearchResult> {
  // The artist's own answers (title, audience, goals) give the style and mood words to search for.
  const context = `${c.name} ${c.audienceDescription} ${c.goals}`;
  const round1 = buildQueries(c.genre, c.targetCountries, extra, context);
  const round2 = buildRelatedQueries(c.genre, context, round1);
  const round3 = round1.filter((q) => /submi/.test(q)).slice(0, 10); // same searches, deeper pages
  const rounds: { queries: string[]; startPage: number }[] = [
    { queries: round1, startPage: 0 }, { queries: round2, startPage: 0 }, { queries: round3, startPage: 3 },
  ];

  const url = (id: string) => `https://open.spotify.com/playlist/${id}`;
  const knownEmails = new Set((await db.select({ email: curators.email }).from(curators)).map((r) => r.email));
  const ctx = { genre: c.genre, countries: c.targetCountries, extra, context, related: relatedTerms(c.genre) };
  const found = new Map<string, SpotifyPlaylist>();
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => { rejected[reason] = (rejected[reason] ?? 0) + 1; };
  const candidates: Candidate[] = [];
  const ran: string[] = [];
  const deadline = Date.now() + 75_000; // keep the page responsive
  let stoppedBy: SearchResult["stoppedBy"];
  let roundsRun = 0;

  try {
    for (const round of rounds) {
      if (candidates.length >= target || Date.now() > deadline) break;
      roundsRun++;
      const fresh: SpotifyPlaylist[] = [];
      for (const q of round.queries) {
        if (Date.now() > deadline) { stoppedBy = "time"; break; }
        ran.push(round.startPage ? `${q} (more results)` : q);
        for (const p of await searchPlaylists(q, { pages: 3, startPage: round.startPage })) {
          if (!found.has(p.id)) { found.set(p.id, p); fresh.push(p); }
        }
      }
      const urls = fresh.map((p) => url(p.id));
      const knownUrls = new Set(
        urls.length ? (await db.select({ url: curators.playlistUrl }).from(curators).where(inArray(curators.playlistUrl, urls))).map((k) => k.url) : [],
      );
      for (const p of fresh) {
        if (knownUrls.has(url(p.id))) { reject("already in your curator list"); continue; }
        const first = evaluatePlaylist(p, ctx);
        if (!first.ok) { reject(first.rejected.reason); continue; }
        if (knownEmails.has(first.candidate.email)) { reject("already in your curator list"); continue; }
        if (candidates.some((x) => x.email === first.candidate.email)) continue;
        // Only now ask Spotify for followers (one request per promising playlist).
        const d = await playlistDetails(p.id);
        const final = evaluatePlaylist({ ...p, followers: d.followers, description: d.description ?? p.description }, ctx);
        if (!final.ok) { reject(final.rejected.reason); continue; }
        candidates.push(final.candidate);
      }
    }
  } catch (err) {
    // Spotify asked us to slow down: keep what we have.
    if (!(err instanceof SpotifyError)) throw err;
    stoppedBy = "spotify-limit";
  }
  candidates.sort((a, b) => b.score - a.score);
  return { checked: found.size, candidates: candidates.slice(0, max), queries: ran, rejected, stoppedBy, rounds: roundsRun };
}

/** Saves found curators (validated again on the server). Returns how many were new. */
export async function addCandidates(c: Pick<Campaign, "genre" | "targetCountries">, list: Partial<Candidate>[], userId: string | null): Promise<number> {
  let added = 0;
  for (const v of list) {
    const parsed = curatorSchema.safeParse({
      name: v.curatorName ?? "",
      email: v.email ?? "",
      playlistName: v.playlistName ?? "",
      playlistUrl: v.playlistUrl ?? "",
      submissionSource: `Email published in the Spotify playlist description: “${(v.description ?? "").slice(0, 300)}”`,
      genres: [c.genre],
      countries: c.targetCountries,
      followers: v.followers === null || v.followers === undefined ? "" : String(v.followers),
      notes: "Found with Find curators (Spotify search).",
    });
    if (!parsed.success) continue;
    const r = await db.insert(curators).values({ ...parsed.data, createdBy: userId }).onConflictDoNothing().returning({ id: curators.id });
    added += r.length;
  }
  return added;
}

/** Good matches only, so the automatic run doesn't fill the list with weak ones. */
const AUTO_MIN_SCORE = 45;

export type AutoResult = { added: number; prepared: number; total: number; note?: string } | { error: string } | null;

/**
 * Runs automatically when a campaign becomes pitchable: finds matching curators, adds them and
 * prepares pitch emails. Nothing is sent: staff still check the emails and press Send all.
 * Never throws, so it can't block the approval itself.
 */
export async function autoFindCurators(c: Campaign, userId: string | null): Promise<AutoResult> {
  if (!spotifyConfigured() || !isPitchable(c)) return null;
  await db.update(campaigns).set({ curatorsSearchedAt: new Date() }).where(eq(campaigns.id, c.id));
  try {
    // Aim for CURATOR_TARGET pitches in total for this campaign (emails already prepared or sent count).
    const have = await pitchCount(c.id);
    const need = Math.max(0, CURATOR_TARGET - have);
    let added = 0;
    let note: string | undefined;
    if (need > 0) {
      const r = await searchCurators(c, [], 60, need);
      const good = r.candidates.filter((x) => x.score >= AUTO_MIN_SCORE).slice(0, need);
      added = await addCandidates(c, good, userId);
      if (r.stoppedBy === "spotify-limit") note = "Spotify's request limit was reached; search again later for more.";
    }
    const { added: prepared } = await prepareCampaignPitches(c);
    const total = await pitchCount(c.id);
    await addTimelineEntry({
      campaignId: c.id, authorId: userId, kind: "note", visibility: "internal",
      body: `Automatic curator search: ${added} new curator${added === 1 ? "" : "s"} found on Spotify, ${prepared} pitch email${prepared === 1 ? "" : "s"} prepared (not sent yet). ${total} of ${CURATOR_TARGET} curators for this campaign.${note ? ` ${note}` : ""}`,
    });
    return { added, prepared, total, note };
  } catch (err) {
    if (!(err instanceof SpotifyError)) console.error("[auto-curators]", err);
    return { error: err instanceof SpotifyError ? err.message : "Searching Spotify failed." };
  }
}
