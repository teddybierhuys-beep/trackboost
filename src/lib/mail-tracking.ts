/**
 * Pure helpers for following up curator emails (no network or database, so they can be unit tested):
 * webhook signature checks, delivery event mapping and reading replies.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** Verifies a Resend (Svix) webhook: HMAC-SHA256 over "id.timestamp.body" with the base64 secret. */
export function verifySvixSignature(
  body: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = Buffer.from(createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64"));
  return signature.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const given = Buffer.from(value);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export type DeliveryStatus = "delivered" | "delayed" | "bounced" | "complained";
/** Resend event type → what we store. Other events (sent, opened, clicked) are ignored. */
export function deliveryFromEvent(type: string): DeliveryStatus | null {
  switch (type) {
    case "email.delivered": return "delivered";
    case "email.delivery_delayed": return "delayed";
    case "email.bounced": return "bounced";
    case "email.complained": return "complained";
    default: return null;
  }
}
const RANK: Record<DeliveryStatus, number> = { delayed: 0, delivered: 1, bounced: 2, complained: 3 };
/** Events can arrive out of order: only move "forward" (delayed → delivered → bounced → complained). */
export function nextDelivery(current: string | null, incoming: DeliveryStatus): DeliveryStatus | null {
  if (!current || !(current in RANK)) return incoming;
  return RANK[incoming] > RANK[current as DeliveryStatus] ? incoming : null;
}

/** The new part of a reply: drops quoted lines and everything from "On … wrote:" onwards. */
export function replyText(text: string): string {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^(On|Op|Am|Le|El)\s.+(wrote|schreef|schrieb|a écrit|escribió):\s*$/i.test(line.trim())) break;
    if (/^-{2,}\s*(Original Message|Oorspronkelijk bericht|Ursprüngliche Nachricht)/i.test(line.trim())) break;
    if (/^From:\s/i.test(line.trim()) && out.length > 0) break;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** "stop", "unsubscribe" or "afmelden" as (the start of) the subject or the reply itself. */
export function isOptOut(subject: string, reply: string): boolean {
  const s = subject.replace(/^(re|aw|antw|sv|fw|fwd)\s*:\s*/gi, "").trim().toLowerCase();
  const first = reply.trim().split(/\n/)[0]?.trim().toLowerCase() ?? "";
  const words = /^(stop|unsubscribe|remove me|afmelden|uitschrijven|abmelden)\b/;
  return words.test(s) || words.test(first);
}

/**
 * True when the reply seems to say the song was added. Only a hint for staff: negations
 * ("not added", "won't add") don't count, and staff always confirm.
 */
export function mentionsAdded(reply: string): boolean {
  const t = reply.toLowerCase();
  if (/\b(not|n't|no|unfortunately|sadly|helaas|niet|nicht|leider)\b[^.!?\n]{0,40}\b(add|added|adding|toegevoegd|toevoegen|hinzugefügt|playlist)/.test(t)) return false;
  return /\b(added|i've added|i have added|just added|is now (on|in)|toegevoegd|staat (nu )?(in|op)|hinzugefügt|placed it|featured it|will add|gonna add)\b/.test(t);
}

/** Short preview for the admin page. */
export function snippet(reply: string, max = 280): string {
  const one = reply.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}
