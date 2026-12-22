import "server-only";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { authTokens, rateLimits, sessions } from "@/db/schema";

let lastRun = 0;

/**
 * Removes expired sessions, used-up tokens and old rate-limit counters so the
 * database doesn't keep growing. Runs at most once an hour per server, in the
 * background of a normal request; errors are logged and never break the request.
 */
export function cleanupExpiredRows() {
  if (Date.now() - lastRun < 3600_000) return;
  lastRun = Date.now();
  void (async () => {
    try {
      await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
      await db.delete(authTokens).where(lt(authTokens.expiresAt, sql`now() - interval '7 days'`));
      await db.delete(rateLimits).where(lt(rateLimits.windowStart, sql`now() - interval '2 days'`));
    } catch (err) {
      console.error("[cleanup] failed", err);
    }
  })();
}
