import { randomBytes, createHash } from "node:crypto";

// No 0/O/1/I/L so references are easy to read aloud and type.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function shortCode(length = 6): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export const campaignReference = () => `TB-${shortCode(6)}`;
export const orderReference = () => `ORD-${shortCode(8)}`;

/** Random URL-safe secret token (for sessions, email verification, password reset). */
export const secretToken = () => randomBytes(32).toString("base64url");

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
