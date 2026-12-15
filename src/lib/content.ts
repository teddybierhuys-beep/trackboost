import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { siteContent } from "@/db/schema";
import { CONTENT_DEFAULTS, type SiteContent } from "./content-defaults";

export type ContentKey = keyof SiteContent;

export async function getContent<K extends ContentKey>(...keys: K[]): Promise<Pick<SiteContent, K>> {
  const rows = await db.select().from(siteContent).where(inArray(siteContent.key, keys));
  const out = {} as Pick<SiteContent, K>;
  for (const key of keys) {
    const row = rows.find((r) => r.key === key);
    out[key] = (row?.value as SiteContent[K]) ?? CONTENT_DEFAULTS[key];
  }
  return out;
}

export async function setContent<K extends ContentKey>(key: K, value: SiteContent[K], userId: string) {
  await db
    .insert(siteContent)
    .values({ key, value, updatedBy: userId })
    .onConflictDoUpdate({ target: siteContent.key, set: { value, updatedBy: userId, updatedAt: new Date() } });
}
