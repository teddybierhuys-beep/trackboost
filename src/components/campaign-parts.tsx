import clsx from "clsx";
import { Check, ExternalLink, FileText, Lock, X } from "lucide-react";
import type { Campaign, CampaignUpdate } from "@/db/schema";
import { COUNTRIES, STATUS_LABEL } from "@/lib/constants";
import { date, dateTime } from "@/lib/format";

const FLOW = ["submitted", "under_review", "approved", "in_progress", "completed"] as const;

/** What each step means for the artist, shown under the status bar. */
const STATUS_HELP: Record<(typeof FLOW)[number], string> = {
  submitted: "We've received your campaign. Once the payment is confirmed, a campaign manager listens to your track, usually within two working days.",
  under_review: "A campaign manager is reviewing your track and goals. You'll get an email with the decision.",
  approved: "Your campaign is approved. We're preparing the plan and will confirm the start date here.",
  in_progress: "Your campaign is running. Updates and verified results appear below as they come in.",
  completed: "Your campaign has finished. The final report and results are below.",
};

export function StatusTrack({ status }: { status: Campaign["status"] }) {
  if (status === "rejected" || status === "draft") {
    return (
      <div className={clsx("flex items-center gap-3 rounded-xl border p-4 text-sm", status === "rejected" ? "border-danger/25 bg-danger/[0.06] text-danger" : "border-white/10 bg-white/[0.02] text-fg-muted")}>
        {status === "rejected" ? <X className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
        {status === "rejected" ? "This campaign was not approved. See the updates below for the reason." : "This campaign is a draft. Submit it when you're ready."}
      </div>
    );
  }
  const current = FLOW.indexOf(status);
  return (
    <div>
    <ol className="grid grid-cols-5 gap-2" aria-label="Campaign status">
      {FLOW.map((s, i) => (
        <li key={s} aria-current={i === current ? "step" : undefined}>
          <div className={clsx("h-1.5 rounded-full", i < current || status === "completed" ? "bg-violet-500" : i === current ? "bg-gradient-to-r from-violet-500 to-violet-500/30" : "bg-white/10")} />
          <div className={clsx("mt-2 flex items-center gap-1.5 text-[11px] sm:text-xs", i <= current ? "text-fg" : "text-fg-subtle")}>
            {i < current || status === "completed" ? <Check className="hidden h-3 w-3 text-violet-400 sm:block" /> : null}
            {STATUS_LABEL[s]}
            {i === current && <span className="sr-only"> (current step)</span>}
          </div>
        </li>
      ))}
    </ol>
    <p className="mt-3 text-[13px] text-fg-muted">{STATUS_HELP[status]}</p>
    </div>
  );
}

export function CampaignDetails({ c, managerEmail }: { c: Campaign; managerEmail?: string | null }) {
  const rows: [string, React.ReactNode][] = [
    ["Campaign ID", <span key="r" className="font-mono">{c.reference}</span>],
    ["Spotify track", <a key="s" href={c.spotifyTrackUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-400 hover:underline break-all">Open in Spotify <ExternalLink className="h-3 w-3" /></a>],
    ["Artist", c.artistName],
    ["Package", c.packageName],
    ["Genre", c.genre],
    ["Release date", c.releaseDate ? date(c.releaseDate) : "Not given"],
    ["Target countries", c.targetCountries.map((x) => COUNTRIES[x] ?? x).join(", ")],
    ["Start date", c.startDate ? date(c.startDate) : "To be scheduled"],
    ["End date", c.endDate ? date(c.endDate) : "To be scheduled"],
    ["Campaign manager", managerEmail ?? "To be assigned"],
    ["Submitted", c.submittedAt ? dateTime(c.submittedAt) : "—"],
  ];
  return (
    <dl className="divide-y divide-white/[0.05] text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-fg-subtle">{k}</dt>
          <dd className="text-right text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div>
      <div className="flex justify-between text-[13px]"><span className="text-fg-muted">Delivery progress</span><span className="tabular-nums text-fg">{value}%</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-label="Delivery progress" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-blue-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const KIND_LABEL: Record<CampaignUpdate["kind"], string> = { status_change: "Status", progress: "Update", note: "Internal note", report: "Report" };

export function Timeline({ items, showInternal }: { items: { update: CampaignUpdate; authorEmail: string | null; fileName: string | null }[]; showInternal?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-fg-muted">No updates yet.</p>;
  return (
    <ol aria-label="Campaign timeline" className="relative space-y-6 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-white/[0.08]">
      {items.map(({ update: u, authorEmail, fileName }) => (
        <li key={u.id} className="relative pl-7">
          <span className={clsx("absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full ring-4 ring-ink-850", u.visibility === "internal" ? "bg-warning" : u.kind === "status_change" ? "bg-violet-500" : "bg-blue-400")} />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-fg-subtle">
            <span className="font-medium text-fg-muted">{KIND_LABEL[u.kind]}</span>
            <span>·</span>
            <time dateTime={new Date(u.createdAt).toISOString()}>{dateTime(u.createdAt)}</time>
            {showInternal && authorEmail && <><span>·</span><span>{authorEmail}</span></>}
            {u.visibility === "internal" && <span className="inline-flex items-center gap-1 rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-warning"><Lock className="h-2.5 w-2.5" />Internal</span>}
          </div>
          <p className="mt-1 whitespace-pre-line text-sm leading-6 text-fg">{u.body}</p>
          {u.fileId && (
            <a href={`/api/files/${u.fileId}`} className="mt-2 inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-[13px] text-fg hover:border-white/20">
              <FileText className="h-3.5 w-3.5 text-violet-400" /> {fileName ?? "Download file"}
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}
