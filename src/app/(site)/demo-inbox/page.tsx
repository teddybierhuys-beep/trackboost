import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/env";
import { dateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Demo inbox", robots: { index: false } };

/**
 * DEMO_MODE only: shows the signed-in user the emails TrackBoost generated for
 * them (verification, password reset, …), because the demo sends no real email.
 * Returns 404 when DEMO_MODE is off.
 */
export default async function DemoInbox() {
  if (!isDemoMode()) notFound();
  const user = await getCurrentUser();
  const mails = user
    ? await db.select().from(emailOutbox).where(eq(emailOutbox.toEmail, user.email)).orderBy(desc(emailOutbox.createdAt)).limit(30)
    : [];
  return (
    <div className="container-page max-w-3xl py-14">
      <p className="eyebrow">Demo only</p>
      <h1 className="mt-3 text-3xl font-semibold text-fg">Your demo inbox</h1>
      <p className="mt-3 text-sm leading-6 text-fg-muted">
        This demo doesn&apos;t send real emails. Every email TrackBoost would send to you appears here, so you can click the confirmation and reset links.
        {!user && <> <Link href="/login?next=/demo-inbox" className="text-fg underline">Sign in</Link> to see your emails. For a password reset, sign in as admin and open Admin → Email outbox.</>}
      </p>
      <div className="mt-8 space-y-4">
        {user && mails.length === 0 && <p className="text-sm text-fg-muted">No emails yet.</p>}
        {mails.map((m) => {
          const link = m.text.match(/https?:\/\/\S+/)?.[0];
          const path = link ? new URL(link).pathname + new URL(link).search : null;
          return (
            <article key={m.id} className="card p-5">
              <div className="text-xs text-fg-subtle">{dateTime(m.createdAt)}</div>
              <h2 className="mt-1 font-medium text-fg">{m.subject}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-fg-muted">{m.text.replace(/https?:\/\/\S+/g, "").trim()}</p>
              {path && <Link href={path} className="mt-3 inline-block rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-500">Open link from this email</Link>}
            </article>
          );
        })}
      </div>
    </div>
  );
}
