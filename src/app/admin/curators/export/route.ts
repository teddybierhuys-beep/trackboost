import { asc } from "drizzle-orm";
import { db } from "@/db";
import { curators } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/guards";

/** CSV backup of the curator list (admin only), same ";" layout as the import. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) return new Response("Not found", { status: 404 });
  const rows = await db.select().from(curators).orderBy(asc(curators.name));
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join(", ") : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ["Name", "Email", "Playlist", "Playlist URL", "Submission source", "Genres", "Countries", "Followers", "Opted out", "Notes"];
  const lines = rows.map((c) =>
    [c.name, c.email, c.playlistName, c.playlistUrl, c.submissionSource, c.genres, c.countries, c.followers, c.optedOut ? "yes" : "no", c.notes].map(cell).join(";"),
  );
  return new Response("\uFEFF" + [header.map(cell).join(";"), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trackboost-curators-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
