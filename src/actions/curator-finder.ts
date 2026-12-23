"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/auth/guards";
import type { Candidate } from "@/lib/curator-finder";
import { addCandidates, CURATOR_TARGET, searchCurators } from "@/lib/curator-search";
import { getCampaignForPitching, isPitchable, pitchCount, prepareCampaignPitches } from "@/lib/pitches";
import { rateLimit } from "@/lib/rate-limit";
import { spotifyConfigured, SpotifyError } from "@/lib/spotify";

export type FinderState = {
  ok: boolean;
  message: string;
  candidates?: Candidate[];
  queries?: string[];
  rejected?: Record<string, number>;
} | null;

const MAX_RESULTS = 40;

/** Searches Spotify for more curators (optionally with extra words); the admin ticks which to add. */
export async function findCuratorsAction(_: FinderState, form: FormData): Promise<FinderState> {
  const admin = await assertAdmin();
  const id = String(form.get("campaignId") ?? "");
  const c = /^[0-9a-f-]{36}$/i.test(id) ? await getCampaignForPitching(id) : null;
  if (!c) return { ok: false, message: "Campaign not found." };
  if (!spotifyConfigured()) return { ok: false, message: "Spotify keys are missing. Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Render (Environment)." };
  if (!(await rateLimit(`curator-search:${admin.id}`, 15, 3600))) return { ok: false, message: "You've searched a lot in the last hour. Spotify limits requests; try again later." };

  const extra = String(form.get("keywords") ?? "").split(",").map((w) => w.trim()).filter((w) => w.length > 1 && w.length < 40);
  try {
    const have = await pitchCount(c.id);
    const r = await searchCurators(c, extra, MAX_RESULTS, Math.max(5, CURATOR_TARGET - have));
    const n = r.candidates.length;
    const reach = have + n;
    const why =
      r.stoppedBy === "spotify-limit" ? " Spotify's request limit was reached, so the search stopped early; try again later (the limit resets within a day)."
      : reach < CURATOR_TARGET ? ` That's ${reach} of the ${CURATOR_TARGET} we aim for: every search (${r.rounds} round${r.rounds === 1 ? "" : "s"}, related styles included) has been tried. Most playlists don't publish an email or ask for submissions. Try other words (a mood, a related genre), add countries, or search again in a few days.`
      : "";
    return {
      ok: true,
      message: `${r.checked} playlists checked. ${n} new curator${n === 1 ? "" : "s"} publicly invite submissions by email.${
        n === 0 && r.rejected["already in your curator list"] ? ` ${r.rejected["already in your curator list"]} fitting curators are already in your list.` : ""
      }${why}`,
      candidates: r.candidates,
      queries: r.queries,
      rejected: r.rejected,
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
  const picked: Partial<Candidate>[] = [];
  for (const raw of form.getAll("candidate").map(String).slice(0, MAX_RESULTS)) {
    try { picked.push(JSON.parse(raw) as Partial<Candidate>); } catch { /* ignore malformed */ }
  }
  const added = await addCandidates(c, picked, admin.id);
  let prepared = 0;
  if (isPitchable(c)) prepared = (await prepareCampaignPitches(c)).added;
  revalidatePath(`/admin/campaigns/${c.id}/pitches`);
  redirect(`/admin/campaigns/${c.id}/pitches?added=${added}&prepared=${prepared}`);
}
