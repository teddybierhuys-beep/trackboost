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
  opts: { replyTo?: string } = {},
) {
  const content = (templates[template] as (p: typeof params) => ReturnType<(typeof templates)[T]>)(params);
  await deliverEmail({ to, template, ...content, replyTo: opts.replyTo });
}

/** Team inbox for notifications, or null when none is configured. */
export function staffInbox(): string | null {
  const { STAFF_NOTIFY_EMAIL, EMAIL_REPLY_TO } = env();
  return STAFF_NOTIFY_EMAIL || EMAIL_REPLY_TO || null;
}

export type DeliveryResult = { status: "logged" | "sent" | "failed"; outboxId: string; error?: string };

/**
 * Logs an email in the outbox and delivers it with the configured provider.
 * Never throws for delivery problems; the result says what happened.
 */
export async function deliverEmail(mail: {
  to: string;
  template: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<DeliveryResult> {
  const { EMAIL_PROVIDER, RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO } = env();
  const { to, template, subject, html, text } = mail;
  const replyTo = mail.replyTo ?? EMAIL_REPLY_TO;

  const [row] = await db
    .insert(emailOutbox)
    .values({ toEmail: to, template, subject, html, text, provider: EMAIL_PROVIDER })
    .returning({ id: emailOutbox.id });

  if (EMAIL_PROVIDER === "outbox") {
    await db.update(emailOutbox).set({ status: "logged" }).where(eq(emailOutbox.id, row.id));
    if (process.env.NODE_ENV !== "production") console.info(`[email:outbox] ${template} → ${to}: ${subject}`);
    return { status: "logged", outboxId: row.id };
  }

  try {
    if (!RESEND_API_KEY) throw new Error("EMAIL_PROVIDER=resend but RESEND_API_KEY is not set");
    const send = () =>
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
          // Same key on a retry, so Resend never sends the email twice.
          "Idempotency-Key": row.id,
        },
        body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}), ...(mail.headers ? { headers: mail.headers } : {}) }),
        signal: AbortSignal.timeout(15000),
      });
    // One retry after a short pause for temporary problems (network, rate limit, server error).
    let res = await send().catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await send();
    }
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(body.message ?? `Resend responded ${res.status}`);
    await db
      .update(emailOutbox)
      .set({ status: "sent", providerId: body.id ?? null, sentAt: new Date() })
      .where(eq(emailOutbox.id, row.id));
    return { status: "sent", outboxId: row.id };
  } catch (err) {
    console.error("[email] send failed", err);
    const error = String(err instanceof Error ? err.message : err).slice(0, 500);
    await db.update(emailOutbox).set({ status: "failed", error }).where(eq(emailOutbox.id, row.id));
    return { status: "failed", outboxId: row.id, error };
  }
}

export const appUrl = (path: string) => new URL(path, env().APP_URL).toString();
