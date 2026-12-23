"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { assertAdmin } from "@/lib/auth/guards";
import { addTimelineEntry } from "@/lib/campaigns";
import { autoFindCurators } from "@/lib/curator-search";
import { OWN_RELEASE_PACKAGE } from "@/lib/constants";
import { campaignReference } from "@/lib/ids";
import { spotifyConfigured, trackInfo } from "@/lib/spotify";
import { fieldErrors, ownReleaseSchema } from "@/lib/validation";


/** One-step campaign for TrackBoost's own releases: no payment, approved straight away, curators searched. */
export async function createOwnReleaseAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await assertAdmin();
  const raw = {
    spotifyTrackUrl: String(form.get("spotifyTrackUrl") ?? ""),
    genre: String(form.get("genre") ?? ""),
    targetCountries: form.getAll("targetCountries").map(String),
    name: String(form.get("name") ?? ""),
    artistName: String(form.get("artistName") ?? ""),
  };
  const values = { ...raw, targetCountries: raw.targetCountries.join(",") };
  const parsed = ownReleaseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Some details need your attention.", errors: fieldErrors(parsed.error), values };
  const d = parsed.data;

  // Title and artist come from Spotify; typed values win.
  let name = d.name;
  let artistName = d.artistName;
  if ((!name || !artistName) && spotifyConfigured()) {
    const id = d.spotifyTrackUrl.match(/track\/([A-Za-z0-9]{22})/)?.[1];
    const t = id ? await trackInfo(id).catch(() => null) : null;
    name ||= t?.name ?? "";
    artistName ||= t?.artists ?? "";
  }
  if (!name || !artistName) {
    return { ok: false, message: "Spotify didn't give the title and artist. Please type them below.", errors: { ...(!name && { name: "Enter the track title." }), ...(!artistName && { artistName: "Enter the artist name." }) }, values };
  }

  const [campaign] = await db
    .insert(campaigns)
    .values({
      reference: campaignReference(),
      userId: admin.id,
      packageId: null,
      packageName: OWN_RELEASE_PACKAGE,
      packagePriceCents: 0,
      name: name.slice(0, 100),
      artistName: artistName.slice(0, 80),
      spotifyTrackUrl: d.spotifyTrackUrl,
      genre: d.genre,
      targetCountries: d.targetCountries,
      audienceDescription: `${d.genre} listeners in the chosen countries.`,
      goals: "Own release: reach fitting playlist curators (no payment involved).",
      status: "approved",
      submittedAt: new Date(),
    })
    .returning();
  await addTimelineEntry({ campaignId: campaign.id, authorId: admin.id, kind: "status_change", visibility: "artist", body: "Own release created by TrackBoost (no payment). Status: Approved." });
  revalidatePath("/admin/campaigns");

  const found = await autoFindCurators(campaign, admin.id);
  const q = found && "added" in found ? `?added=${found.added}&prepared=${found.prepared}&auto=1${found.note ? `&note=${encodeURIComponent(found.note)}` : ""}` : found ? `?error=${encodeURIComponent(found.error)}` : "";
  redirect(`/admin/campaigns/${campaign.id}/pitches${q}`);
}
