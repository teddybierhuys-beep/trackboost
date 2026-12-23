import "server-only";
import { and, asc, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { autoFindCurators, CURATOR_TARGET } from "@/lib/curator-search";
import { pitchCount, PITCHABLE_STATUSES } from "@/lib/pitches";
import { spotifyConfigured } from "@/lib/spotify";

/** Arbitrary but fixed key: only one server instance runs the background search at a time. */
const LOCK_KEY = 74_201_918;
/** Each campaign is searched again at most this often (new playlists appear slowly; Spotify limits requests). */
const RESEARCH_AFTER_HOURS = 12;
/** Campaigns handled per run, to stay well within Spotify's limits. */
const PER_RUN = 3;

/**
 * Tops up running campaigns that have fewer than CURATOR_TARGET curators: searches Spotify, adds fitting
 * curators and prepares pitch emails. Never sends anything: an admin still checks and presses Send all.
 */
export async function topUpCurators(): Promise<void> {
  if (!spotifyConfigured()) return;
  // Transaction-scoped lock: released automatically, even if the server stops mid-run.
  await db.transaction(async (tx) => {
    const [{ locked }] = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${LOCK_KEY}) as locked`);
    if (!locked) return;
    try {
      const since = new Date(Date.now() - RESEARCH_AFTER_HOURS * 3_600_000);
      const due = await db
        .select()
        .from(campaigns)
        .where(and(inArray(campaigns.status, [...PITCHABLE_STATUSES]), or(isNull(campaigns.curatorsSearchedAt), lt(campaigns.curatorsSearchedAt, since))))
        .orderBy(asc(campaigns.curatorsSearchedAt))
        .limit(20);
      let handled = 0;
      for (const c of due) {
        if (handled >= PER_RUN) break;
        if ((await pitchCount(c.id)) >= CURATOR_TARGET) continue;
        handled++;
        const r = await autoFindCurators(c, null);
        if (r && "added" in r) console.info(`[auto-curators] ${c.reference} "${c.name}": +${r.added} curators, ${r.prepared} emails prepared, ${r.total}/${CURATOR_TARGET}${r.note ? ` (${r.note})` : ""}`);
        else if (r) {
          console.warn(`[auto-curators] ${c.reference} "${c.name}": ${r.error}`);
          if (/limit/i.test(r.error)) break;
        }
      }
      if (handled === 0) console.info("[auto-curators] nothing to do");
    } catch (err) {
      console.error("[auto-curators] run failed", err);
    }
  });
}
