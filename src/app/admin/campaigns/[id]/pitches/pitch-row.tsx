"use client";
import { ExternalLink, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { deletePitchDraft, savePitch, setPitchOutcome, setPitchSelected } from "@/actions/curators";
import { PITCH_OUTCOMES } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Field, FormMessage, Input, SubmitButton, Textarea, type FormState } from "@/components/ui/form";

type Pitch = { id: string; subject: string; body: string; selected: boolean; status: "draft" | "sending" | "sent" | "failed" | "skipped"; error: string | null; sentAt: string | null; outcome?: string | null; delivery?: string | null; replyAt?: string | null; replySnippet?: string | null; replyMentionsAdded?: boolean };
type Cur = { name: string; email: string; playlistName: string; playlistUrl: string; followers: number | null; optedOut: boolean; submissionSource: string };

const STATUS = {
  sent: { tone: "success", label: "Sent" },
  sending: { tone: "warning", label: "Sending…" },
  failed: { tone: "danger", label: "Failed" },
  skipped: { tone: "neutral", label: "Skipped" },
} as const;
const DELIVERY: Record<string, { tone: "success" | "warning" | "danger"; label: string }> = {
  delivered: { tone: "success", label: "Delivered" },
  delayed: { tone: "warning", label: "Delivery delayed" },
  bounced: { tone: "danger", label: "Bounced: not delivered" },
  complained: { tone: "danger", label: "Marked as spam" },
};

export function PitchRow({ pitch, curator }: { pitch: Pitch; curator: Cur }) {
  const [selected, setSelected] = useState(pitch.selected);
  const [, start] = useTransition();
  const [state, action] = useActionState<FormState, FormData>(savePitch, null);
  const editable = pitch.status === "draft" && !curator.optedOut;
  const e = state?.errors ?? {};

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        {editable ? (
          <input
            type="checkbox"
            aria-label={`Send to ${curator.name}`}
            checked={selected}
            onChange={(ev) => { const v = ev.target.checked; setSelected(v); start(() => setPitchSelected(pitch.id, v)); }}
            className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
          />
        ) : <span className="w-4 shrink-0" />}
        <details className="min-w-0 flex-1 group">
          <summary className="cursor-pointer list-none">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-fg">{curator.name}</span>
              <span className="text-xs text-fg-subtle">{curator.email}</span>
              {curator.optedOut && <Badge tone="danger">Opted out</Badge>}
              {pitch.status !== "draft" && <Badge tone={STATUS[pitch.status].tone}>{STATUS[pitch.status].label}</Badge>}
              {pitch.delivery && pitch.delivery in DELIVERY && <Badge tone={DELIVERY[pitch.delivery].tone}>{DELIVERY[pitch.delivery].label}</Badge>}
              {pitch.replyAt && <Badge tone="violet">Replied</Badge>}
              {pitch.replyMentionsAdded && pitch.outcome !== "added" && <Badge tone="warning">Reply mentions adding: check</Badge>}
            </span>
            <span className="mt-0.5 block truncate text-[13px] text-fg-muted">{pitch.subject}</span>
            {pitch.replySnippet && <span className="mt-1 block rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[13px] text-fg-muted">“{pitch.replySnippet}”</span>}
            {pitch.error && pitch.status !== "skipped" && <span className="block text-xs text-danger">{pitch.error}</span>}
          </summary>
          <div className="mt-3 space-y-4 rounded-xl border border-white/[0.06] bg-ink-900/50 p-4">
            <p className="text-xs text-fg-subtle">
              Playlist: <a href={curator.playlistUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-400 hover:underline">{curator.playlistName} <ExternalLink className="h-3 w-3" /></a>
              {" · "}Followers: {curator.followers === null ? "Not available" : curator.followers.toLocaleString("en")}
              <span className="block">Asks for submissions: {curator.submissionSource}</span>
            </p>
            {editable ? (
              <form action={action} className="space-y-4" noValidate>
                <FormMessage state={state} />
                <input type="hidden" name="pitchId" value={pitch.id} />
                <Field label="Subject" name={`subject-${pitch.id}`} error={e.subject}><Input name="subject" id={`subject-${pitch.id}`} aria-describedby={e.subject ? `subject-${pitch.id}-error` : undefined} defaultValue={pitch.subject} error={e.subject} /></Field>
                <Field label="Message" name={`body-${pitch.id}`} error={e.body} hint="An opt-out line is added automatically at the bottom."><Textarea name="body" id={`body-${pitch.id}`} aria-describedby={e.body ? `body-${pitch.id}-error` : undefined} rows={12} defaultValue={pitch.body} error={e.body} /></Field>
                <div className="flex items-center gap-2">
                  <SubmitButton size="sm" pendingLabel="Saving…">Save text</SubmitButton>
                  <button formAction={deletePitchDraft} aria-label="Remove this email" className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-fg-subtle hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                </div>
              </form>
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-[13px] leading-6 text-fg-muted">{pitch.body}</pre>
            )}
          </div>
        </details>
        {pitch.status === "sent" && (
          <select
            aria-label={`Reply from ${curator.name}`}
            defaultValue={pitch.outcome ?? ""}
            onChange={(ev) => { const v = ev.target.value; start(() => setPitchOutcome(pitch.id, v)); }}
            className="h-8 shrink-0 rounded-lg border border-white/10 bg-ink-900 px-2 text-xs text-fg-muted"
          >
            <option value="">No reply yet</option>
            {Object.entries(PITCH_OUTCOMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
      </div>
    </li>
  );
}
