"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { artistProfiles, users } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { assertUser } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroyAllSessions, destroySession } from "@/lib/auth/session";
import { appUrl, sendEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { fieldErrors, password as passwordSchema, profileSchema } from "@/lib/validation";

const PROFILE_FIELDS = ["artistName", "country", "genre", "spotifyUrl", "instagramUrl", "tiktokUrl", "bio"] as const;

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  const raw = Object.fromEntries(PROFILE_FIELDS.map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error), values: raw };
  await db
    .insert(artistProfiles)
    .values({ userId: user.id, ...parsed.data })
    .onConflictDoUpdate({ target: artistProfiles.userId, set: parsed.data });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Profile saved.", values: raw };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  const current = String(form.get("currentPassword") ?? "");
  const next = String(form.get("newPassword") ?? "");
  const parsed = passwordSchema.safeParse(next);
  if (!parsed.success) return { ok: false, errors: { newPassword: parsed.error.issues[0].message } };
  if (current === next) return { ok: false, errors: { newPassword: "Choose a password that's different from your current one." } };
  // Stops someone with access to an open session from guessing the password endlessly.
  if (!(await rateLimit(`change-password:${user.id}`, 5, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes and try again." };
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!(await verifyPassword(current, row.hash))) return { ok: false, errors: { currentPassword: "Your current password is incorrect." } };
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  // Sign out other devices, keep this one signed in.
  await destroyAllSessions(user.id);
  await createSession(user.id);
  await sendEmail(user.email, "passwordChanged", { url: appUrl("/forgot-password") });
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

/** Signs out every other browser and device (e.g. after using a shared computer). */
export async function signOutEverywhere() {
  const user = await assertUser();
  await destroyAllSessions(user.id);
  await createSession(user.id);
  redirect("/dashboard/profile?signedout=1");
}

/** GDPR: permanently delete the account. Orders are kept (anonymised) for bookkeeping. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  if (user.role !== "artist") return { ok: false, message: "Staff accounts must be removed by another administrator." };
  if (String(form.get("confirm") ?? "") !== "DELETE") return { ok: false, errors: { confirm: 'Type DELETE to confirm.' } };
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!(await verifyPassword(String(form.get("password") ?? ""), row.hash))) return { ok: false, errors: { password: "Password is incorrect." } };
  await destroySession();
  const email = user.email;
  await db.delete(users).where(eq(users.id, user.id)); // cascades to profile, sessions, campaigns, updates, metrics
  await sendEmail(email, "accountDeleted", {});
  redirect("/?account-deleted=1");
}
