"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { campaignMetrics, campaigns, contactMessages, packages, users, type CampaignStatus, emailOutbox } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { assertAdmin, assertStaff } from "@/lib/auth/guards";
import { addTimelineEntry } from "@/lib/campaigns";
import { autoFindCurators } from "@/lib/curator-search";
import { getCampaignForPitching, isPitchable } from "@/lib/pitches";
import { STATUS_LABEL, REPORT_MAX_BYTES } from "@/lib/constants";
import { setContent } from "@/lib/content";
import type { SiteContent } from "@/lib/content-defaults";
import { appUrl, deliverEmail, sendEmail } from "@/lib/email";
import { storeUpload, UploadError } from "@/lib/files";
import { refundOrder } from "@/lib/payments";
import { fieldErrors, metricSchema, packageSchema, statusSchema } from "@/lib/validation";
import { z } from "zod";

const uuid = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(s)) throw new Error("Invalid id");
  return s;
};

async function campaignWithOwner(id: string) {
  const [row] = await db
    .select({ c: campaigns, email: users.email })
    .from(campaigns)
    .innerJoin(users, eq(users.id, campaigns.userId))
    .where(eq(campaigns.id, id));
  if (!row) throw new Error("Campaign not found");
  return row;
}

/* ------------------------------------------------------------ campaigns */

export async function changeCampaignStatus(_: FormState, form: FormData): Promise<FormState> {
  const staff = await assertStaff();
  const id = uuid(form.get("campaignId"));
  const parsed = statusSchema.safeParse(form.get("status"));
  if (!parsed.success) return { ok: false, message: "Choose a valid status." };
  const status: CampaignStatus = parsed.data;
  const note = String(form.get("note") ?? "").trim().slice(0, 2000);
  const notify = form.get("notify") === "on";

  const { c, email } = await campaignWithOwner(id);
  if (c.status === status) return { ok: false, message: `The campaign is already ${STATUS_LABEL[status].toLowerCase()}.` };
  if (c.status === "draft") return { ok: false, message: "Drafts can't be changed by staff until the artist submits them." };

  await db
    .update(campaigns)
    .set({ status, ...(status === "completed" ? { progress: 100 } : {}) })
    .where(eq(campaigns.id, id));
  await addTimelineEntry({
    campaignId: id,
    authorId: staff.id,
    kind: "status_change",
    visibility: "artist",
    body: `Status changed to ${STATUS_LABEL[status]}.${note ? `\n\n${note}` : ""}`,
  });

  if (notify) {
    const url = appUrl(`/dashboard/campaigns/${id}`);
    if (status === "approved") await sendEmail(email, "campaignApproved", { campaign: c.name, reference: c.reference, url });
    else if (status === "completed") await sendEmail(email, "campaignCompleted", { campaign: c.name, reference: c.reference, url });
    else await sendEmail(email, "campaignStatus", { campaign: c.name, reference: c.reference, status: STATUS_LABEL[status], url, note: note || undefined });
  }
  // First time a campaign can be pitched: find curators and prepare emails straight away (nothing is sent).
  let found = "";
  if (!isPitchable(c) && (status === "approved" || status === "in_progress")) {
    const fresh = await getCampaignForPitching(id);
    const r = fresh ? await autoFindCurators(fresh, staff.id, staff.artistName ?? "The TrackBoost team") : null;
    if (r && "added" in r) found = `&found=${r.added}&prepared=${r.prepared}`;
  }
  revalidatePath(`/admin/campaigns/${id}`);
  // Redirect so the confirmation survives the page re-render (the review panel disappears after a decision).
  redirect(`/admin/campaigns/${id}?changed=${status}${notify ? "&notified=1" : ""}${found}`);
}

const scheduleSchema = z
  .object({
    managerId: z.string().transform((v) => v || null).refine((v) => v === null || /^[0-9a-f-]{36}$/i.test(v)).nullable(),
    startDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).transform((v) => v || null).nullable(),
    endDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).transform((v) => v || null).nullable(),
    progress: z.coerce.number().int().min(0, "0–100").max(100, "0–100"),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, { path: ["endDate"], message: "End date is before the start date." });

export async function updateCampaignPlan(_: FormState, form: FormData): Promise<FormState> {
  await assertStaff();
  const id = uuid(form.get("campaignId"));
  const parsed = scheduleSchema.safeParse({
    managerId: String(form.get("managerId") ?? ""),
    startDate: String(form.get("startDate") ?? ""),
    endDate: String(form.get("endDate") ?? ""),
    progress: String(form.get("progress") ?? "0"),
  });
  if (!parsed.success) return { ok: false, message: "Please check the fields.", errors: fieldErrors(parsed.error) };
  if (parsed.data.managerId) {
    const [m] = await db.select().from(users).where(and(eq(users.id, parsed.data.managerId), inArray(users.role, ["admin", "manager"])));
    if (!m) return { ok: false, errors: { managerId: "Choose a staff member." } };
  }
  await db.update(campaigns).set(parsed.data).where(eq(campaigns.id, id));
  revalidatePath(`/admin/campaigns/${id}`);
  return { ok: true, message: "Campaign plan saved." };
}

export async function addCampaignUpdate(_: FormState, form: FormData): Promise<FormState> {
  const staff = await assertStaff();
  const id = uuid(form.get("campaignId"));
  const body = String(form.get("body") ?? "").trim();
  const visibility = form.get("visibility") === "internal" ? "internal" : "artist";
  if (body.length < 3) return { ok: false, errors: { body: "Write at least a few words." } };
  if (body.length > 4000) return { ok: false, errors: { body: "Keep it under 4000 characters." } };

  let fileId: string | null = null;
  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    try {
      fileId = await storeUpload(file, { ownerId: staff.id, purpose: "report", allowed: ["pdf", "png", "jpeg", "webp", "csv"], maxBytes: REPORT_MAX_BYTES });
    } catch (e) {
      if (e instanceof UploadError) return { ok: false, errors: { file: e.message } };
      throw e;
    }
  }
  await addTimelineEntry({
    campaignId: id,
    authorId: staff.id,
    kind: visibility === "internal" ? "note" : fileId ? "report" : "progress",
    visibility,
    body,
    fileId,
  });
  const notify = visibility === "artist" && form.get("notify") === "on";
  if (notify) {
    const { c, email } = await campaignWithOwner(id);
    await sendEmail(email, "campaignUpdate", { campaign: c.name, reference: c.reference, body, hasFile: !!fileId, url: appUrl(`/dashboard/campaigns/${id}`) });
  }
  revalidatePath(`/admin/campaigns/${id}`);
  return { ok: true, message: visibility === "internal" ? "Internal note added (not visible to the artist)." : notify ? "Update published and emailed to the artist." : "Update published to the artist." };
}

export async function addMetrics(_: FormState, form: FormData): Promise<FormState> {
  const staff = await assertStaff();
  const id = uuid(form.get("campaignId"));
  const keys = ["periodStart", "periodEnd", "impressions", "clicks", "adSpend", "spotifyProfileVisits", "source", "sourceDetail"];
  const raw = Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = metricSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the fields.", errors: fieldErrors(parsed.error), values: raw };
  const d = parsed.data;
  await db.insert(campaignMetrics).values({
    campaignId: id,
    periodStart: d.periodStart,
    periodEnd: d.periodEnd,
    impressions: d.impressions,
    clicks: d.clicks,
    adSpendCents: d.adSpend,
    spotifyProfileVisits: d.spotifyProfileVisits,
    source: d.source,
    sourceDetail: d.sourceDetail,
    enteredBy: staff.id,
  });
  revalidatePath(`/admin/campaigns/${id}`);
  return { ok: true, message: "Verified metrics saved. They're now visible to the artist." };
}

export async function deleteMetric(form: FormData) {
  await assertStaff();
  const id = uuid(form.get("metricId"));
  const campaignId = uuid(form.get("campaignId"));
  await db.delete(campaignMetrics).where(and(eq(campaignMetrics.id, id), eq(campaignMetrics.campaignId, campaignId)));
  revalidatePath(`/admin/campaigns/${campaignId}`);
}

/* --------------------------------------------------------------- orders */

export async function refundOrderAction(form: FormData) {
  await assertAdmin();
  const orderId = uuid(form.get("orderId"));
  const back = String(form.get("back") ?? "/admin/orders");
  try {
    await refundOrder(orderId);
  } catch (e) {
    redirect(`${back.startsWith("/admin") ? back : "/admin/orders"}?error=${encodeURIComponent(e instanceof Error ? e.message : "Refund failed")}`);
  }
  revalidatePath("/admin/orders");
  redirect(`${back.startsWith("/admin") ? back : "/admin/orders"}?refunded=1`);
}

/* ------------------------------------------------------------- packages */

export async function savePackage(_: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const raw = {
    name: String(form.get("name") ?? ""),
    slug: String(form.get("slug") ?? ""),
    tagline: String(form.get("tagline") ?? ""),
    price: String(form.get("price") ?? "").replace(",", "."),
    features: String(form.get("features") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
    adSpendIncluded: form.get("adSpendIncluded") === "on",
    adSpendNote: String(form.get("adSpendNote") ?? ""),
    durationDays: String(form.get("durationDays") ?? "28"),
    isActive: form.get("isActive") === "on",
    isHighlighted: form.get("isHighlighted") === "on",
    sortOrder: String(form.get("sortOrder") ?? "0"),
  };
  const parsed = packageSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the fields.", errors: fieldErrors(parsed.error) };
  const { price, ...rest } = parsed.data;
  const data = { ...rest, priceCents: Math.round(price * 100) };

  const [clash] = await db.select({ id: packages.id }).from(packages).where(eq(packages.slug, data.slug));
  if (clash && clash.id !== id) return { ok: false, errors: { slug: "Another package already uses this slug." } };

  if (id) await db.update(packages).set(data).where(eq(packages.id, uuid(id)));
  else await db.insert(packages).values(data);
  revalidatePath("/", "layout");
  redirect("/admin/packages?saved=1");
}

export async function togglePackage(form: FormData) {
  await assertAdmin();
  const id = uuid(form.get("id"));
  const [p] = await db.select().from(packages).where(eq(packages.id, id));
  if (p) await db.update(packages).set({ isActive: !p.isActive }).where(eq(packages.id, id));
  revalidatePath("/", "layout");
}

/* -------------------------------------------------------------- content */

const str = (max: number) => z.string().trim().min(1, "Required").max(max);
const contentSchemas = {
  home: z.object({
    heroEyebrow: str(80), heroTitle: str(120), heroSubtitle: str(300), ctaPrimary: str(40), ctaSecondary: str(40),
    howTitle: str(120), howText: str(800),
    benefits: z.array(z.object({ title: str(80), text: str(300) })).min(1).max(9),
    finalTitle: str(160), finalText: str(400),
  }),
  services: z.array(z.object({
    slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "Use lowercase letters, numbers and dashes"),
    title: str(80), summary: str(200), description: str(1200),
    deliverables: z.array(str(200)).min(1).max(12),
  })).min(1).max(12),
  faqs: z.array(z.object({ question: str(200), answer: str(1500) })).min(1).max(30),
  pricing: z.object({ intro: str(400), adSpendNote: str(600), disclaimer: str(600) }),
  about: z.object({ mission: str(600), approach: str(1500), values: z.array(z.object({ title: str(80), text: str(300) })).min(1).max(8) }),
} satisfies { [K in keyof SiteContent]: z.ZodType<SiteContent[K]> };

export async function saveContent(_: FormState, form: FormData): Promise<FormState> {
  const admin = await assertAdmin();
  const key = String(form.get("key") ?? "") as keyof SiteContent;
  if (!(key in contentSchemas)) return { ok: false, message: "Unknown content section." };
  let json: unknown;
  try {
    json = JSON.parse(String(form.get("value") ?? ""));
  } catch {
    return { ok: false, message: "Could not read the content. Please try again." };
  }
  const parsed = contentSchemas[key].safeParse(json);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, message: `${i.path.join(" › ") || "Content"}: ${i.message}` };
  }
  await setContent(key, parsed.data as never, admin.id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved. The website now shows the new content." };
}

/* ------------------------------------------------------- users/messages */

export async function setUserRole(form: FormData) {
  const admin = await assertAdmin();
  const id = uuid(form.get("userId"));
  const role = z.enum(["artist", "manager", "admin"]).parse(form.get("role"));
  if (id === admin.id) throw new Error("You can't change your own role.");
  await db.update(users).set({ role }).where(eq(users.id, id));
  revalidatePath(`/admin/artists/${id}`);
}

export async function setMessageStatus(form: FormData) {
  await assertStaff();
  const id = uuid(form.get("id"));
  const status = z.enum(["new", "read", "archived"]).parse(form.get("status"));
  await db.update(contactMessages).set({ status }).where(eq(contactMessages.id, id));
  revalidatePath("/admin/messages");
}

export async function markAllMessagesRead() {
  await assertStaff();
  await db.update(contactMessages).set({ status: "read" }).where(eq(contactMessages.status, "new"));
  revalidatePath("/admin", "layout");
}

/** Sends a failed email again (admin only). A new outbox row records the new attempt. */
export async function resendEmailAction(form: FormData) {
  await assertAdmin();
  const id = uuid(form.get("id"));
  const [mail] = await db.select().from(emailOutbox).where(eq(emailOutbox.id, id));
  if (!mail || mail.status !== "failed") redirect("/admin/emails");
  const r = await deliverEmail({ to: mail.toEmail, template: mail.template, subject: mail.subject, html: mail.html, text: mail.text });
  revalidatePath("/admin/emails");
  redirect(`/admin/emails?id=${r.outboxId}&resent=${r.status}`);
}
