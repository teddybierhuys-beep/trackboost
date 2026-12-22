"use server";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { artistProfiles, rateLimits, users } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { dummyHash, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroyAllSessions, destroySession, getCurrentUser } from "@/lib/auth/session";
import { consumeToken, issueToken } from "@/lib/auth/tokens";
import { appUrl, sendEmail } from "@/lib/email";
import { cleanupExpiredRows } from "@/lib/cleanup";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { email as emailSchema, fieldErrors, loginSchema, registerSchema, resetSchema } from "@/lib/validation";

/** Only allow redirects to paths on this site. */
function safeNext(next: unknown, fallback: string) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

const findUserByEmail = async (email: string) =>
  (await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`).limit(1))[0];

async function sendVerification(userId: string, to: string) {
  const token = await issueToken(userId, "verify_email");
  await sendEmail(to, "verifyEmail", { url: appUrl(`/verify-email?token=${token}`) });
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const raw = {
    artistName: String(form.get("artistName") ?? ""),
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    confirmPassword: String(form.get("confirmPassword") ?? ""),
    acceptTerms: form.get("acceptTerms") ?? undefined,
  };
  const values = { artistName: raw.artistName, email: raw.email };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error), values };

  if (!(await rateLimit(`register:${await clientIp()}`, 10, 3600))) {
    return { ok: false, message: "Too many sign-up attempts. Please try again later.", values };
  }
  const { artistName, email, password } = parsed.data;
  if (await findUserByEmail(email)) {
    return { ok: false, message: "This email is already registered. Sign in, or reset your password.", errors: { email: "Already registered." }, values };
  }

  const passwordHash = await hashPassword(password);
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({ email, passwordHash }).returning();
    await tx.insert(artistProfiles).values({ userId: u.id, artistName });
    return u;
  });

  await sendVerification(user.id, email);
  await sendEmail(email, "welcome", { name: artistName, dashboardUrl: appUrl("/dashboard") });
  await createSession(user.id);
  redirect(safeNext(form.get("next"), "/dashboard?welcome=1"));
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  cleanupExpiredRows();
  const raw = { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") };
  const values = { email: raw.email };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error), values };

  const { email, password } = parsed.data;
  const ip = await clientIp();
  const allowed = (await rateLimit(`login:${ip}:${email}`, 8, 900)) && (await rateLimit(`login-ip:${ip}`, 100, 900));
  if (!allowed) return { ok: false, message: "Too many sign-in attempts. Wait 15 minutes and try again.", values };

  const user = await findUserByEmail(email);
  const valid = await verifyPassword(password, user?.passwordHash ?? dummyHash());
  if (!user || !valid) return { ok: false, message: "Email or password is incorrect.", values };

  // A successful sign-in clears the failed-attempt counter for this account.
  await db.delete(rateLimits).where(eq(rateLimits.key, `login:${ip}:${email}`));
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id);
  const fallback = user.role === "artist" ? "/dashboard" : "/admin";
  redirect(safeNext(form.get("next"), fallback));
}

export async function logout() {
  await destroySession();
  redirect("/login?signedout=1");
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const raw = String(form.get("email") ?? "");
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address.", errors: { email: "Enter a valid email address." }, values: { email: raw } };
  const done: FormState = {
    ok: true,
    message: "If an account exists for that email, we've sent a link to reset your password. It's valid for 1 hour.",
  };
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 3600))) return done;
  // Also per address, so nobody can flood one inbox with reset emails from many IPs.
  if (!(await rateLimit(`reset-email:${parsed.data}`, 3, 3600))) return done;
  const user = await findUserByEmail(parsed.data);
  if (user) {
    const token = await issueToken(user.id, "reset_password");
    await sendEmail(user.email, "passwordReset", { url: appUrl(`/reset-password?token=${token}`) });
  }
  return done; // Same answer either way, so nobody can find out who has an account.
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const raw = {
    token: String(form.get("token") ?? ""),
    password: String(form.get("password") ?? ""),
    confirmPassword: String(form.get("confirmPassword") ?? ""),
  };
  const parsed = resetSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const userId = await consumeToken(parsed.data.token, "reset_password");
  if (!userId) return { ok: false, message: "This reset link is invalid or has expired. Request a new one." };
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.password), emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` })
    .where(eq(users.id, userId));
  await destroyAllSessions(userId);
  redirect("/login?reset=1");
}

export async function confirmEmail(_: FormState, form: FormData): Promise<FormState> {
  const userId = await consumeToken(String(form.get("token") ?? ""), "verify_email");
  if (!userId) return { ok: false, message: "This confirmation link is invalid, already used or expired. Sign in to request a new one." };
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  const current = await getCurrentUser();
  redirect(current ? "/dashboard?verified=1" : "/login?verified=1");
}

export async function resendVerification(_prev: FormState): Promise<FormState> {
  void _prev;
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  if (user.emailVerifiedAt) return { ok: true, message: "Your email is already confirmed." };
  if (!(await rateLimit(`verify-resend:${user.id}`, 3, 3600))) {
    return { ok: false, message: "You've requested several emails already. Please check your inbox and spam folder." };
  }
  await sendVerification(user.id, user.email);
  return { ok: true, message: `We've sent a new confirmation link to ${user.email}.` };
}
