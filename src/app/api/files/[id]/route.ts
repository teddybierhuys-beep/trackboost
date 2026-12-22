import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { campaignUpdates, campaigns, files } from "@/db/schema";
import { isStaff } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Serves an uploaded file to people allowed to see it: staff, the uploader,
 * or the artist who owns the campaign the file belongs to.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const [file] = await db.select().from(files).where(eq(files.id, id));
  if (!file) return new Response("Not found", { status: 404 });

  let allowed = isStaff(user) || file.ownerId === user.id;
  if (!allowed) {
    const linked = await db
      .select({ id: campaigns.id })
      .from(campaigns)
      .leftJoin(campaignUpdates, eq(campaignUpdates.campaignId, campaigns.id))
      .where(
        and(
          eq(campaigns.userId, user.id),
          or(eq(campaigns.artworkFileId, id), and(eq(campaignUpdates.fileId, id), eq(campaignUpdates.visibility, "artist"))),
        ),
      )
      .limit(1);
    allowed = linked.length > 0;
  }
  if (!allowed) return new Response("Not found", { status: 404 });

  const inline = file.mimeType.startsWith("image/");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.sizeBytes),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${file.filename.replace(/"/g, "")}"`,
      // Files never change after upload, so browsers may keep them for a day (private: never shared caches).
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
