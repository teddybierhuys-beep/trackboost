import "server-only";
import { db } from "@/db";
import { files } from "@/db/schema";

type Kind = "png" | "jpeg" | "webp" | "pdf" | "csv";
const MIME: Record<Kind, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  csv: "text/csv",
};

/** Detects the real file type from its first bytes, ignoring the name and the browser's claim. */
export function sniff(buf: Buffer): Kind | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.length >= 5 && buf.toString("ascii", 0, 5) === "%PDF-") return "pdf";
  if (buf.length > 0 && !buf.includes(0) && /^[\x09\x0a\x0d\x20-\x7e -￿]*$/.test(buf.subarray(0, 2048).toString("utf8"))) return "csv";
  return null;
}

export class UploadError extends Error {}

/**
 * Validates and stores an uploaded file in Postgres (works on every host,
 * including serverless, without separate storage configuration).
 */
export async function storeUpload(
  file: File,
  opts: { ownerId: string; purpose: "artwork" | "report"; allowed: Kind[]; maxBytes: number },
): Promise<string> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > opts.maxBytes) throw new UploadError(`The file is too large (max ${Math.round(opts.maxBytes / 1048576)} MB).`);
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind || !opts.allowed.includes(kind)) {
    throw new UploadError(`Unsupported file type. Allowed: ${opts.allowed.map((k) => k.toUpperCase()).join(", ")}.`);
  }
  const safeName = (file.name || "upload").replace(/[^\w.\- ]+/g, "_").slice(-100);
  const [row] = await db
    .insert(files)
    .values({ ownerId: opts.ownerId, purpose: opts.purpose, filename: safeName, mimeType: MIME[kind], sizeBytes: buf.length, data: buf })
    .returning({ id: files.id });
  return row.id;
}
