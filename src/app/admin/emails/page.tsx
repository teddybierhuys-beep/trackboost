import { desc, eq, ilike, or, and, type SQL } from "drizzle-orm";
import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { resendEmailAction } from "@/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Email outbox" };

const TONE = { sent: "success", logged: "neutral", failed: "danger", queued: "warning" } as const;

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ id?: string; status?: string; q?: string; resent?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const provider = env().EMAIL_PROVIDER;
  const status = (["sent", "failed", "logged"] as const).find((s) => s === sp.status);
  const q = sp.q?.trim().slice(0, 100);
  const filters: SQL[] = [];
  if (status) filters.push(eq(emailOutbox.status, status));
  if (q) filters.push(or(ilike(emailOutbox.toEmail, `%${q}%`), ilike(emailOutbox.subject, `%${q}%`))!);
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, q, ...extra })) if (v) p.set(k, v);
    return `/admin/emails${p.size ? `?${p}` : ""}`;
  };
  const rows = await db
    .select({ id: emailOutbox.id, to: emailOutbox.toEmail, subject: emailOutbox.subject, template: emailOutbox.template, status: emailOutbox.status, error: emailOutbox.error, createdAt: emailOutbox.createdAt })
    .from(emailOutbox)
    .where(and(...filters))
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
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[["All", undefined], ["Sent", "sent"], ["Failed", "failed"], ["Not sent", "logged"]].map(([label, s]) => (
          <Link key={label} href={qs({ status: s, id: undefined })} aria-current={status === s ? "page" : undefined} className={"rounded-lg px-3 py-1.5 text-[13px] " + (status === s ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg")}>{label}</Link>
        ))}
        <form action="/admin/emails" className="ml-auto">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="sr-only" htmlFor="email-search">Search emails</label>
          <input id="email-search" name="q" defaultValue={q} placeholder="Search by address or subject" className="h-8 w-64 max-w-full rounded-lg border border-white/10 bg-ink-900 px-3 text-[13px] text-fg placeholder:text-fg-subtle focus:border-violet-500 focus:outline-none" />
        </form>
      </div>
      {rows.length === 0 ? <EmptyState icon={<Mail className="h-5 w-5" />} title="No emails yet" text="Registration, campaign and payment emails appear here." /> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <Section className="[&>div]:p-0">
            <ul className="divide-y divide-white/[0.05]">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={qs({ id: r.id })} className={"flex items-start justify-between gap-3 px-5 py-3 hover:bg-white/[0.02] " + (selected?.id === r.id ? "bg-white/[0.04]" : "")}>
                    <span className="min-w-0"><span className="block truncate text-sm text-fg">{r.subject}</span><span className="text-xs text-fg-subtle">{r.to} · {r.template} · {dateTime(r.createdAt)}</span>{r.error && <span className="block text-xs text-danger">{r.error}</span>}</span>
                    <Badge tone={TONE[r.status]}>{r.status === "logged" ? "not sent" : r.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
          {selected ? (
            <Section title={selected.subject} description={`To ${selected.toEmail}`} actions={selected.status === "failed" && <form action={resendEmailAction}><input type="hidden" name="id" value={selected.id} /><Button size="sm" variant="secondary">Send again</Button></form>}>
              {sp.resent && <p role="status" className={"mb-3 rounded-lg px-3 py-2 text-[13px] " + (sp.resent === "failed" ? "bg-danger/10 text-danger" : "bg-success/10 text-success")}>{sp.resent === "failed" ? "Sending failed again. Check the error and your email settings." : "Email sent again."}</p>}
              <iframe title="Email preview" sandbox="" srcDoc={selected.html} className="h-[560px] w-full rounded-lg border border-white/[0.06] bg-white" />
            </Section>
          ) : <p className="text-sm text-fg-muted">Select an email to preview it.</p>}
        </div>
      )}
    </>
  );
}
