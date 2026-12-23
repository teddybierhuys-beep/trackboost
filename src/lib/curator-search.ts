import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { curators, type Campaign } from "@/db/schema";
import { addTimelineEntry } from "@/lib/campaigns";
import { buildQueries, evaluatePlaylist, type Candidate } from "@/lib/curator-finder";
import { isPitchable, prepareCampaignPitches } from "@/lib/pitches";
import { playlistDetails, searchPlaylists, spotifyConfigured, SpotifyError, type SpotifyPlaylist } from "@/lib/spotify";
import { curatorSchema } from "@/lib/validation";

export type SearchResult = { checked: number; candidates: Candidate[]; queries: string[]; rejected: Record<string, number> };

/** Searches Spotify for playlists whose curators publicly invite submissions by email (skips curators already in the list). */
export async function searchCurators(c: Pick<Campaign, "genre" | "targetCountries" | "name" | "audienceDescription" | "goals">, extra: string[] = [], max = 40): Promise<SearchResult> {
  // The artist's own answers (title, audience, goals) give the style and mood words to search for.
  const context = `${c.name} ${c.audienceDescription} ${c.goals}`;
  const queries = buildQueries(c.genre, c.targetCountries, extra, context);
  const found = new Map<string, SpotifyPlaylist>();
  const deadline = Date.now() + 45_000; // keep the page responsive
  for (const q of queries) {
    if (Date.now() > deadline) break;
    for (const p of await searchPlaylists(q, { pages: 3 })) if (!found.has(p.id)) found.set(p.id, p);
  }
  const url = (id: string) => `https://open.spotify.com/playlist/${id}`;
  const urls = [...found.keys()].map(url);
  const knownUrls = new Set(
    urls.length ? (await db.select({ url: curators.playlistUrl }).from(curators).where(inArray(curators.playlistUrl, urls))).map((k) => k.url) : [],
  );
  const knownEmails = new Set((await db.select({ email: curators.email }).from(curators)).map((r) => r.email));

  const ctx = { genre: c.genre, countries: c.targetCountries, extra, context };
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => { rejected[reason] = (rejected[reason] ?? 0) + 1; };
  const candidates: Candidate[] = [];
  for (const p of found.values()) {
    if (knownUrls.has(url(p.id))) { reject("already in your curator list"); continue; }
    const first = evaluatePlaylist(p, ctx);
    if (!first.ok) { reject(first.rejected.reason); continue; }
    if (knownEmails.has(first.candidate.email)) { reject("already in your curator list"); continue; }
    // Only now ask Spotify for followers (one request per promising playlist).
    const d = await playlistDetails(p.id);
    const final = evaluatePlaylist({ ...p, followers: d.followers, description: d.description ?? p.description }, ctx);
    if (!final.ok) { reject(final.rejected.reason); continue; }
    if (!candidates.some((x) => x.email === final.candidate.email)) candidates.push(final.candidate);
  }
  candidates.sort((a, b) => b.score - a.score);
  return { checked: found.size, candidates: candidates.slice(0, max), queries, rejected };
}

/** Saves found curators (validated again on the server). Returns how many were new. */
export async function addCandidates(c: Pick<Campaign, "genre" | "targetCountries">, list: Partial<Candidate>[], userId: string): Promise<number> {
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
const AUTO_MAX = 25;

export type AutoResult = { added: number; prepared: number } | { error: string } | null;

/**
 * Runs automatically when a campaign becomes pitchable: finds matching curators, adds them and
 * prepares pitch emails. Nothing is sent: staff still check the emails and press Send all.
 * Never throws, so it can't block the approval itself.
 */
export async function autoFindCurators(c: Campaign, userId: string, senderName: string): Promise<AutoResult> {
  if (!spotifyConfigured() || !isPitchable(c)) return null;
  try {
    const { candidates } = await searchCurators(c, [], AUTO_MAX * 2);
    const good = candidates.filter((x) => x.score >= AUTO_MIN_SCORE).slice(0, AUTO_MAX);
    const added = await addCandidates(c, good, userId);
    const { added: prepared } = await prepareCampaignPitches(c, senderName);
    await addTimelineEntry({
      campaignId: c.id, authorId: userId, kind: "note", visibility: "internal",
      body: `Automatic curator search: ${added} new curator${added === 1 ? "" : "s"} found on Spotify, ${prepared} pitch email${prepared === 1 ? "" : "s"} prepared (not sent yet).`,
    });
    return { added, prepared };
  } catch (err) {
    if (!(err instanceof SpotifyError)) console.error("[auto-curators]", err);
    return { error: err instanceof SpotifyError ? err.message : "Searching Spotify failed." };
  }
}
