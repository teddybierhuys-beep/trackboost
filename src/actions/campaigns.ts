"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { campaigns, orders, packages } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { assertUser } from "@/lib/auth/guards";
import { addTimelineEntry } from "@/lib/campaigns";
import { autoFindCurators } from "@/lib/curator-search";
import { ARTWORK_MAX_BYTES } from "@/lib/constants";
import { appUrl, sendEmail } from "@/lib/email";
import { storeUpload, UploadError } from "@/lib/files";
import { campaignReference, orderReference } from "@/lib/ids";
import { startCheckout } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { campaignSchema, fieldErrors } from "@/lib/validation";

const FIELDS = ["packageId", "name", "artistName", "spotifyTrackUrl", "genre", "audienceDescription", "goals"] as const;

/**
 * Creates (or updates a draft of) a campaign.
 * intent=draft  → saved as Draft, no payment.
 * intent=submit → status Submitted, an order is created and the artist is sent to checkout.
 */
export async function saveCampaign(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  const intent = form.get("intent") === "draft" ? "draft" : "submit";
  const draftId = String(form.get("draftId") ?? "") || null;

  const text = Object.fromEntries(FIELDS.map((k) => [k, String(form.get(k) ?? "")])) as Record<(typeof FIELDS)[number], string>;
  const raw = { ...text, targetCountries: form.getAll("targetCountries").map(String) };
  const values = { ...text, targetCountries: raw.targetCountries.join(",") };

  const parsed = campaignSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Some details need your attention.", errors: fieldErrors(parsed.error), values };
  }
  if (intent === "submit" && !user.emailVerifiedAt) {
    return { ok: false, message: "Please confirm your email address before submitting. You can save this campaign as a draft for now.", values };
  }
  if (!(await rateLimit(`campaign:${user.id}`, 30, 3600))) {
    return { ok: false, message: "You've saved many campaigns in a short time. Please try again later.", values };
  }

  const [pkg] = await db.select().from(packages).where(and(eq(packages.id, parsed.data.packageId), eq(packages.isActive, true)));
  if (!pkg) return { ok: false, message: "That package is no longer available. Please choose another.", errors: { packageId: "Choose a package." }, values };

  // Draft being edited must belong to this user and still be a draft.
  let existing: typeof campaigns.$inferSelect | undefined;
  if (draftId) {
    [existing] = await db
      .select()
      .from(campaigns)
      .where(and(eq(campaigns.id, draftId), eq(campaigns.userId, user.id), eq(campaigns.status, "draft")));
    if (!existing) return { ok: false, message: "This draft can no longer be edited.", values };
  }

  let artworkFileId = existing?.artworkFileId ?? null;
  const artwork = form.get("artwork");
  if (artwork instanceof File && artwork.size > 0) {
    try {
      artworkFileId = await storeUpload(artwork, { ownerId: user.id, purpose: "artwork", allowed: ["png", "jpeg", "webp"], maxBytes: ARTWORK_MAX_BYTES });
    } catch (e) {
      if (e instanceof UploadError) return { ok: false, message: e.message, errors: { artwork: e.message }, values };
      throw e;
    }
  }

  // Admins can run campaigns for TrackBoost's own releases without paying themselves.
  const internal = intent === "submit" && form.get("internal") === "on" && user.role === "admin";

  const data = {
    ...parsed.data,
    packageName: pkg.name,
    packagePriceCents: pkg.priceCents,
    artworkFileId,
    status: internal ? ("approved" as const) : intent === "submit" ? ("submitted" as const) : ("draft" as const),
    submittedAt: intent === "submit" ? new Date() : null,
  };

  const { campaign, order } = await db.transaction(async (tx) => {
    const [campaign] = existing
      ? await tx.update(campaigns).set(data).where(eq(campaigns.id, existing.id)).returning()
      : await tx.insert(campaigns).values({ ...data, userId: user.id, reference: campaignReference() }).returning();
    let order: typeof orders.$inferSelect | null = null;
    if (intent === "submit" && !internal) {
      [order] = await tx
        .insert(orders)
        .values({ reference: orderReference(), userId: user.id, campaignId: campaign.id, packageName: pkg.name, amountCents: pkg.priceCents, currency: pkg.currency })
        .returning();
    }
    return { campaign, order };
  });

  revalidatePath("/dashboard");
  if (intent === "draft") redirect(`/dashboard/campaigns/${campaign.id}?saved=1`);
  if (internal) {
    await addTimelineEntry({ campaignId: campaign.id, authorId: user.id, kind: "status_change", visibility: "artist", body: "Internal campaign created by TrackBoost for its own release (no payment). Status: Approved." });
    const found = await autoFindCurators({ ...campaign, status: "approved" }, user.id, user.artistName ?? "The TrackBoost team");
    redirect(`/admin/campaigns/${campaign.id}/pitches${found && "added" in found ? `?added=${found.added}&prepared=${found.prepared}&auto=1` : found ? `?error=${encodeURIComponent(found.error)}` : ""}`);
  }

  await addTimelineEntry({ campaignId: campaign.id, authorId: user.id, kind: "status_change", visibility: "artist", body: "Campaign submitted. Our team will review it shortly." });
  await sendEmail(user.email, "campaignSubmitted", { campaign: campaign.name, reference: campaign.reference, url: appUrl(`/dashboard/campaigns/${campaign.id}`) });

  const checkoutUrl = await startCheckout(order!, user.email);
  redirect(checkoutUrl);
}

/** Pay (or retry paying) an order that belongs to the signed-in user. */
export async function payOrder(form: FormData) {
  const user = await assertUser();
  const orderId = String(form.get("orderId") ?? "");
  const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));
  if (!order) throw new Error("Order not found");
  redirect(await startCheckout(order, user.email));
}

export async function deleteDraft(form: FormData) {
  const user = await assertUser();
  const id = String(form.get("campaignId") ?? "");
  await db.delete(campaigns).where(and(eq(campaigns.id, id), eq(campaigns.userId, user.id), eq(campaigns.status, "draft")));
  revalidatePath("/dashboard/campaigns");
  redirect("/dashboard/campaigns?deleted=1");
}

