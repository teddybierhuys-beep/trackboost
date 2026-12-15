import { execSync } from "node:child_process";
import postgres from "postgres";
import { TEST_DB } from "../../playwright.config";

/** Wipes the test database, applies migrations and seeds packages + admin. */
export default async function globalSetup() {
  if (!/test/i.test(TEST_DB)) throw new Error(`Refusing to wipe a database whose URL doesn't contain "test": ${TEST_DB}`);
  const sql = postgres(TEST_DB, { max: 1, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;`);
  await sql.end();
  const env = { ...process.env, DATABASE_URL: TEST_DB, ADMIN_EMAIL: "admin@e2e.test", ADMIN_PASSWORD: "Admin-Password-123" };
  execSync("npx tsx scripts/migrate.ts", { env, stdio: "inherit" });
  execSync("npx tsx scripts/seed.ts", { env, stdio: "inherit" });
}
