import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

function client() {
  if (!globalForDb.pg) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
    globalForDb.pg = postgres(url, {
      max: 10,
      // Supabase's transaction pooler (port 6543) does not support prepared statements.
      prepare: !url.includes(":6543"),
    });
  }
  return globalForDb.pg;
}

export const db = drizzle(client(), { schema });
export { schema };
