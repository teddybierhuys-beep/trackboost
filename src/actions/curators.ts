"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { curatorPitches, curators } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { assertAdmin } from "@/lib/auth/guards";
import { COUNTRIES, GENRES, PITCH_OUTCOMES } from "@/lib/constants";
import { parseCuratorCsv } from "@/lib/pitch-text";
import { getCampaignForPitching, isPitchable, prepareCampaignPitches, sendNextPitch, type SendStep } from "@/lib/pitches";
import { curatorSchema, fieldErrors, pitchEditSchema } from "@/lib/validation";

const uuid = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(s)) throw new Error("Invalid id");
  return s;
};

/* ------------------------------------------------------------- curators */

export async function saveCurator(_: FormState, form: FormData): Promise<FormState> {
  const admin = await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const raw = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    playlistName: String(form.get("playlistName") ?? ""),
    playlistUrl: String(form.get("playlistUrl") ?? ""),
    submissionSource: String(form.get("submissionSource") ?? ""),
    genres: form.getAll("genres").map(String),
    countries: form.getAll("countries").map(String),
    followers: String(form.get("followers") ?? ""),
    notes: String(form.get("notes") ?? ""),
  };
  const parsed = curatorSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the fields.", errors: fieldErrors(parsed.error), values: { ...raw, genres: raw.genres.join(","), countries: raw.countries.join(",") } };

  const [clash] = await db.select({ id: curators.id }).from(curators).where(eq(curators.email, parsed.data.email));
  if (clash && clash.id !== id) return { ok: false, errors: { email: "A curator with this email address already exists." } };

  if (id) await db.update(curators).set(parsed.data).where(eq(curators.id, uuid(id)));
  else await db.insert(curators).values({ ...parsed.data, createdBy: admin.id });
  revalidatePath("/admin/curators");
  redirect("/admin/curators?saved=1");
}

/** Opt-out is honoured everywhere: unsent drafts for this curator are skipped too. */
export async function toggleCuratorOptOut(form: FormData) {
  await assertAdmin();
  const id = uuid(form.get("id"));
  const [cur] = await db.select({ optedOut: curators.optedOut }).from(curators).where(eq(curators.id, id));
  if (!cur) return;
  const optedOut = !cur.optedOut;
  await db.update(curators).set({ optedOut, optedOutAt: optedOut ? new Date() : null }).where(eq(curators.id, id));
  if (optedOut) {
    await db
      .update(curatorPitches)
      .set({ status: "skipped", error: "Curator opted out" })
      .where(and(eq(curatorPitches.curatorId, id), eq(curatorPitches.status, "draft")));
  }
  revalidatePath("/admin/curators");
}

export async function importCurators(_: FormState, form: FormData): Promise<FormState> {
  const admin = await assertAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, errors: { file: "Choose a CSV file." } };
  if (file.size > 2 * 1024 * 1024) return { ok: false, errors: { file: "The file is larger than 2 MB." } };
  const genres = form.getAll("genres").map(String).filter((g) => (GENRES as readonly string[]).includes(g));
  const countries = form.getAll("countries").map(String).filter((c) => c in COUNTRIES);

  const { rows, skipped } = parseCuratorCsv(await file.text());
  if (rows.length === 0) {
    return { ok: false, message: `No curators imported. ${skipped.slice(0, 5).map((s) => `Line ${s.line}: ${s.reason}.`).join(" ")}` };
  }
  const existing = await db.select({ email: curators.email }).from(curators).where(inArray(curators.email, rows.map((r) => r.email)));
  const known = new Set(existing.map((e) => e.email));
  const fresh = rows.filter((r) => !known.has(r.email));
  if (fresh.length) await db.insert(curators).values(fresh.map((r) => ({ ...r, genres, countries, createdBy: admin.id }))).onConflictDoNothing();
  revalidatePath("/admin/curators");
  const parts = [`${fresh.length} curator${fresh.length === 1 ? "" : "s"} imported.`];
  if (known.size) parts.push(`${known.size} already in the list.`);
  if (skipped.length) parts.push(`${skipped.length} row${skipped.length === 1 ? "" : "s"} skipped (no email, not a Spotify playlist, or paid submissions).`);
  return { ok: true, message: parts.join(" ") };
}

/* -------------------------------------------------------------- pitches */

export async function preparePitches(form: FormData) {
  await assertAdmin();
  const id = uuid(form.get("campaignId"));
  const c = await getCampaignForPitching(id);
  if (!c) throw new Error("Campaign not found");
  if (!isPitchable(c)) redirect(`/admin/campaigns/${id}/pitches?error=${encodeURIComponent("Approve the campaign first. Pitches are only prepared for approved or running campaigns.")}`);
  const { added, reason } = await prepareCampaignPitches(c);
  revalidatePath(`/admin/campaigns/${id}/pitches`);
  if (reason) redirect(`/admin/campaigns/${id}/pitches?error=${encodeURIComponent(reason)}`);
  redirect(`/admin/campaigns/${id}/pitches?prepared=${added}`);
}

export async function savePitch(_: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const id = uuid(form.get("pitchId"));
  const parsed = pitchEditSchema.safeParse({ subject: form.get("subject"), body: form.get("body") });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const [row] = await db
    .update(curatorPitches)
    .set(parsed.data)
    .where(and(eq(curatorPitches.id, id), eq(curatorPitches.status, "draft")))
    .returning({ campaignId: curatorPitches.campaignId });
  if (!row) return { ok: false, message: "This email was already sent and can't be changed." };
  revalidatePath(`/admin/campaigns/${row.campaignId}/pitches`);
  return { ok: true, message: "Saved." };
}

export async function setPitchSelected(pitchId: string, selected: boolean) {
  await assertAdmin();
  const id = uuid(pitchId);
  await db.update(curatorPitches).set({ selected }).where(and(eq(curatorPitches.id, id), eq(curatorPitches.status, "draft")));
}

/** Records what came of a sent pitch (shown to the artist). Empty = no reply yet. */
export async function setPitchOutcome(pitchId: string, outcome: string) {
  await assertAdmin();
  const id = uuid(pitchId);
  const value = outcome in PITCH_OUTCOMES ? outcome : null;
  await db.update(curatorPitches).set({ outcome: value }).where(and(eq(curatorPitches.id, id), eq(curatorPitches.status, "sent")));
}

/** Removes an unsent draft. The curator can be prepared again later. */
export async function deletePitchDraft(form: FormData) {
  await assertAdmin();
  const id = uuid(form.get("pitchId"));
  const [row] = await db
    .delete(curatorPitches)
    .where(and(eq(curatorPitches.id, id), eq(curatorPitches.status, "draft")))
    .returning({ campaignId: curatorPitches.campaignId });
  if (row) revalidatePath(`/admin/campaigns/${row.campaignId}/pitches`);
}

/** Called by the "Send all" button, once per email; the server enforces every limit. */
export async function sendNextPitchAction(campaignId: string): Promise<SendStep | { state: "error"; message: string }> {
  const admin = await assertAdmin();
  const id = uuid(campaignId);
  const c = await getCampaignForPitching(id);
  if (!c) return { state: "error", message: "Campaign not found." };
  if (!isPitchable(c)) return { state: "error", message: "Pitches can only be sent for approved or running campaigns." };
  try {
    return await sendNextPitch(id, admin.id);
  } catch (err) {
    console.error("[pitches] send failed", err);
    return { state: "error", message: "Something went wrong. Nothing more was sent." };
  }
}
