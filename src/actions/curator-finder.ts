"use server";
import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { curators } from "@/db/schema";
import { assertAdmin } from "@/lib/auth/guards";
import { buildQueries, evaluatePlaylist, type Candidate } from "@/lib/curator-finder";
import { getCampaignForPitching, isPitchable, prepareCampaignPitches } from "@/lib/pitches";
import { rateLimit } from "@/lib/rate-limit";
import { playlistDetails, searchPlaylists, spotifyConfigured, SpotifyError, type SpotifyPlaylist } from "@/lib/spotify";
import { curatorSchema } from "@/lib/validation";

export type FinderState = {
  ok: boolean;
  message: string;
  candidates?: Candidate[];
  queries?: string[];
  rejected?: Record<string, number>;
} | null;

const MAX_RESULTS = 40;

/** Searches Spotify for playlists whose curators publicly invite submissions by email. */
export async function findCuratorsAction(_: FinderState, form: FormData): Promise<FinderState> {
  const admin = await assertAdmin();
  const id = String(form.get("campaignId") ?? "");
  const c = /^[0-9a-f-]{36}$/i.test(id) ? await getCampaignForPitching(id) : null;
  if (!c) return { ok: false, message: "Campaign not found." };
  if (!spotifyConfigured()) return { ok: false, message: "Spotify keys are missing. Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Render (Environment)." };
  if (!(await rateLimit(`curator-search:${admin.id}`, 15, 3600))) return { ok: false, message: "You've searched a lot in the last hour. Spotify limits requests; try again later." };

  const extra = String(form.get("keywords") ?? "").split(",").map((w) => w.trim()).filter((w) => w.length > 1 && w.length < 40);
  const queries = buildQueries(c.genre, c.targetCountries, extra);
  const market = c.targetCountries[0];

  try {
    const found = new Map<string, SpotifyPlaylist>();
    for (const q of queries) {
      for (const p of await searchPlaylists(q, { market, pages: 2 })) if (!found.has(p.id)) found.set(p.id, p);
    }
    // Skip curators and playlists that are already in the list.
    const urls = [...found.keys()].map((pid) => `https://open.spotify.com/playlist/${pid}`);
    const known = urls.length
      ? await db.select({ email: curators.email, url: curators.playlistUrl }).from(curators).where(inArray(curators.playlistUrl, urls))
      : [];
    const knownUrls = new Set(known.map((k) => k.url));
    const knownEmails = new Set((await db.select({ email: curators.email }).from(curators)).map((r) => r.email));

    const ctx = { genre: c.genre, countries: c.targetCountries, extra };
    const rejected: Record<string, number> = {};
    const candidates: Candidate[] = [];
    for (const p of found.values()) {
      if (knownUrls.has(`https://open.spotify.com/playlist/${p.id}`)) { rejected["already in your curator list"] = (rejected["already in your curator list"] ?? 0) + 1; continue; }
      const first = evaluatePlaylist(p, ctx);
      if (!first.ok) { rejected[first.rejected.reason] = (rejected[first.rejected.reason] ?? 0) + 1; continue; }
      if (knownEmails.has(first.candidate.email)) { rejected["already in your curator list"] = (rejected["already in your curator list"] ?? 0) + 1; continue; }
      // Only now ask Spotify for followers (one request per promising playlist).
      const d = await playlistDetails(p.id);
      const final = evaluatePlaylist({ ...p, followers: d.followers, description: d.description ?? p.description }, ctx);
      if (!final.ok) { rejected[final.rejected.reason] = (rejected[final.rejected.reason] ?? 0) + 1; continue; }
      if (!candidates.some((x) => x.email === final.candidate.email)) candidates.push(final.candidate);
    }
    candidates.sort((a, b) => b.score - a.score);
    const shown = candidates.slice(0, MAX_RESULTS);
    return {
      ok: true,
      message: `${found.size} playlists checked. ${shown.length} curator${shown.length === 1 ? "" : "s"} publicly invite submissions by email.`,
      candidates: shown,
      queries,
      rejected,
    };
  } catch (err) {
    if (err instanceof SpotifyError) return { ok: false, message: err.message };
    console.error("[curator-finder]", err);
    return { ok: false, message: "Searching Spotify failed. Please try again in a minute." };
  }
}

/** Adds the ticked curators to the list and prepares a pitch email for each. */
export async function addFoundCuratorsAction(form: FormData) {
  const admin = await assertAdmin();
  const id = String(form.get("campaignId") ?? "");
  const c = /^[0-9a-f-]{36}$/i.test(id) ? await getCampaignForPitching(id) : null;
  if (!c) redirect("/admin/campaigns");
  const picked = form.getAll("candidate").map(String).slice(0, MAX_RESULTS);
  let added = 0;
  for (const raw of picked) {
    let v: Partial<Candidate>;
    try { v = JSON.parse(raw) as Partial<Candidate>; } catch { continue; }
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
    const r = await db.insert(curators).values({ ...parsed.data, createdBy: admin.id }).onConflictDoNothing().returning({ id: curators.id });
    added += r.length;
  }
  let prepared = 0;
  if (isPitchable(c)) prepared = (await prepareCampaignPitches(c, admin.artistName ?? "The TrackBoost team")).added;
  revalidatePath(`/admin/campaigns/${c.id}/pitches`);
  redirect(`/admin/campaigns/${c.id}/pitches?added=${added}&prepared=${prepared}`);
}
