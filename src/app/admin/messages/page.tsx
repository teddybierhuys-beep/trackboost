import { desc, eq, sql } from "drizzle-orm";
import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { markAllMessagesRead, setMessageStatus } from "@/actions/admin";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { requireStaff } from "@/lib/auth/guards";
import { dateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const rows = await db
    .select()
    .from(contactMessages)
    .where(sp.archived ? eq(contactMessages.status, "archived") : sql`${contactMessages.status} <> 'archived'`)
    .orderBy(desc(contactMessages.createdAt))
    .limit(200);
  return (
    <>
      <PageHeader title="Contact messages" description="Messages sent through the contact form." actions={<div className="flex items-center gap-3">{!sp.archived && rows.some((m) => m.status === "new") && <form action={markAllMessagesRead}><Button size="sm" variant="secondary">Mark all as read</Button></form>}<Link href={sp.archived ? "/admin/messages" : "/admin/messages?archived=1"} className="text-[13px] text-fg-muted hover:text-fg">{sp.archived ? "Show inbox" : "Show archived"}</Link></div>} />
      {rows.length === 0 ? <EmptyState icon={<Inbox className="h-5 w-5" />} title="No messages" text="New contact form messages appear here." /> : (
        <div className="space-y-3">
          {rows.map((m) => (
            <article key={m.id} className="card p-5">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-medium text-fg">{m.subject} {m.status === "new" && <Badge tone="blue">New</Badge>}</h2>
                  <p className="mt-0.5 text-[13px] text-fg-muted">{m.name} · <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="text-violet-400 hover:underline">{m.email}</a> · {dateTime(m.createdAt)}</p>
                </div>
                <div className="flex gap-2">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}&body=${encodeURIComponent(`\n\n---\n${m.name} wrote:\n${m.message.slice(0, 1500)}`)}`} className="inline-flex h-8 items-center rounded-lg bg-violet-600 px-3 text-[13px] font-medium text-white hover:bg-violet-500">Reply</a>
                  {m.status === "new" && <form action={setMessageStatus}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value="read" /><Button size="sm" variant="secondary">Mark read</Button></form>}
                  <form action={setMessageStatus}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value={m.status === "archived" ? "read" : "archived"} /><Button size="sm" variant="ghost">{m.status === "archived" ? "Restore" : "Archive"}</Button></form>
                </div>
              </header>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-fg">{m.message}</p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
