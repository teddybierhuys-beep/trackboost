import { desc, eq } from "drizzle-orm";
import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Email outbox" };

const TONE = { sent: "success", logged: "neutral", failed: "danger", queued: "warning" } as const;

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const provider = env().EMAIL_PROVIDER;
  const rows = await db
    .select({ id: emailOutbox.id, to: emailOutbox.toEmail, subject: emailOutbox.subject, template: emailOutbox.template, status: emailOutbox.status, error: emailOutbox.error, createdAt: emailOutbox.createdAt })
    .from(emailOutbox)
    .orderBy(desc(emailOutbox.createdAt))
    .limit(100);
  const selected = sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? (await db.select().from(emailOutbox).where(eq(emailOutbox.id, sp.id)))[0] : null;

  return (
    <>
      <PageHeader
        title="Email outbox"
        description={provider === "outbox"
          ? "No email provider is connected: emails are stored here but NOT delivered. Connect Resend to send them (see the README)."
          : "Every transactional email and its delivery status."}
      />
      {rows.length === 0 ? <EmptyState icon={<Mail className="h-5 w-5" />} title="No emails yet" text="Registration, campaign and payment emails appear here." /> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <Section className="[&>div]:p-0">
            <ul className="divide-y divide-white/[0.05]">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/emails?id=${r.id}`} className={"flex items-start justify-between gap-3 px-5 py-3 hover:bg-white/[0.02] " + (selected?.id === r.id ? "bg-white/[0.04]" : "")}>
                    <span className="min-w-0"><span className="block truncate text-sm text-fg">{r.subject}</span><span className="text-xs text-fg-subtle">{r.to} · {r.template} · {dateTime(r.createdAt)}</span>{r.error && <span className="block text-xs text-danger">{r.error}</span>}</span>
                    <Badge tone={TONE[r.status]}>{r.status === "logged" ? "not sent" : r.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
          {selected ? (
            <Section title={selected.subject} description={`To ${selected.toEmail}`}>
              <iframe title="Email preview" sandbox="" srcDoc={selected.html} className="h-[560px] w-full rounded-lg border border-white/[0.06] bg-white" />
            </Section>
          ) : <p className="text-sm text-fg-muted">Select an email to preview it.</p>}
        </div>
      )}
    </>
  );
}
