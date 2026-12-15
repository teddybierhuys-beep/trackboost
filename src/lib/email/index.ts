import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { env } from "@/lib/env";
import { templates, type TemplateName } from "./templates";

/**
 * Sends a transactional email.
 *
 * Every email is first written to the email_outbox table (visible in
 * Admin → Emails). Then:
 *  - EMAIL_PROVIDER=outbox  → nothing is sent; status "logged". Use this in
 *    development, or until an email provider is configured.
 *  - EMAIL_PROVIDER=resend  → sent through the Resend API (needs RESEND_API_KEY).
 *
 * Sending never throws: a failed email must not break registration or checkout.
 */
export async function sendEmail<T extends TemplateName>(
  to: string,
  template: T,
  params: Parameters<(typeof templates)[T]>[0],
) {
  const { subject, html, text } = (templates[template] as (p: typeof params) => ReturnType<(typeof templates)[T]>)(params);
  const { EMAIL_PROVIDER, RESEND_API_KEY, EMAIL_FROM } = env();

  const [row] = await db
    .insert(emailOutbox)
    .values({ toEmail: to, template, subject, html, text, provider: EMAIL_PROVIDER })
    .returning({ id: emailOutbox.id });

  if (EMAIL_PROVIDER === "outbox") {
    await db.update(emailOutbox).set({ status: "logged" }).where(eq(emailOutbox.id, row.id));
    if (process.env.NODE_ENV !== "production") console.info(`[email:outbox] ${template} → ${to}: ${subject}`);
    return;
  }

  try {
    if (!RESEND_API_KEY) throw new Error("EMAIL_PROVIDER=resend but RESEND_API_KEY is not set");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html, text }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(body.message ?? `Resend responded ${res.status}`);
    await db
      .update(emailOutbox)
      .set({ status: "sent", providerId: body.id ?? null, sentAt: new Date() })
      .where(eq(emailOutbox.id, row.id));
  } catch (err) {
    console.error("[email] send failed", err);
    await db
      .update(emailOutbox)
      .set({ status: "failed", error: String(err instanceof Error ? err.message : err).slice(0, 500) })
      .where(eq(emailOutbox.id, row.id));
  }
}

export const appUrl = (path: string) => new URL(path, env().APP_URL).toString();
