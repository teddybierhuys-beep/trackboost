"use server";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import type { FormState } from "@/components/ui/form";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { appUrl, sendEmail, staffInbox } from "@/lib/email";
import { contactSchema, fieldErrors } from "@/lib/validation";

export async function submitContact(_: FormState, form: FormData): Promise<FormState> {
  const raw = Object.fromEntries(["name", "email", "subject", "message", "website"].map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error), values: raw };
  }
  // Honeypot filled → pretend success, store nothing.
  if (parsed.data.website) return { ok: true, message: "Thanks! Your message has been sent." };
  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 3600))) {
    return { ok: false, message: "Too many messages from your connection. Please try again in an hour.", values: raw };
  }
  const { name, email, subject, message } = parsed.data;
  await db.insert(contactMessages).values({ name, email, subject, message });
  // Let the team know right away; replying to the notification answers the sender.
  const inbox = staffInbox();
  if (inbox) await sendEmail(inbox, "staffContactMessage", { name, email, subject, message, url: appUrl("/admin/messages") }, { replyTo: email });
  return { ok: true, message: "Thanks! Your message has been sent. We usually reply within two working days." };
}
