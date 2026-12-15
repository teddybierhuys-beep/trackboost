import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { packages } from "@/db/schema";

export const getActivePackages = () =>
  db.select().from(packages).where(eq(packages.isActive, true)).orderBy(asc(packages.sortOrder), asc(packages.priceCents));

export const getAllPackages = () => db.select().from(packages).orderBy(asc(packages.sortOrder), asc(packages.priceCents));
