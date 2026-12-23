import { ExternalLink } from "lucide-react";
import { OUTREACH_MIN_CURATORS, PITCH_OUTCOMES, type PitchOutcome } from "@/lib/constants";
import { date } from "@/lib/format";

type Row = { id: string; playlistName: string; playlistUrl: string; followers: number | null; sentAt: Date | null; outcome: string | null; delivery?: string | null };

/** The artist's overview of curators contacted for their campaign (no email addresses). */
export function ContactedCurators({ rows: all, outreach }: { rows: Row[]; outreach: boolean }) {
  // A bounced email never reached the curator, so it does not count as contacted.
  const rows = all.filter((r) => r.delivery !== "bounced");
  const counts = { replied: 0, added: 0, declined: 0 };
  for (const r of rows) if (r.outcome && r.outcome in counts) counts[r.outcome as PitchOutcome]++;
  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        <span className="font-semibold text-fg tabular-nums">{rows.length}</span>
        {outreach ? ` of at least ${OUTREACH_MIN_CURATORS}` : ""} curator{rows.length === 1 ? "" : "s"} contacted
        {rows.length > 0 && <> · {counts.replied + counts.added + counts.declined} replied · {counts.added} added your song</>}
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-fg-subtle">Not available yet. Curators appear here as soon as we have emailed them.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Curators contacted</caption>
            <thead>
              <tr className="text-left text-xs text-fg-subtle"><th className="py-2 pr-4 font-medium">Playlist</th><th className="py-2 pr-4 font-medium">Contacted</th><th className="py-2 font-medium">Reply</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-4"><a href={r.playlistUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-fg hover:text-violet-400">{r.playlistName} <ExternalLink className="h-3 w-3" /></a></td>
                  <td className="py-2 pr-4 whitespace-nowrap text-fg-muted">{r.sentAt ? date(r.sentAt) : "—"}</td>
                  <td className="py-2 text-fg-muted">{r.delivery === "delivered" && !r.outcome ? "Delivered, no reply yet" : r.outcome && r.outcome in PITCH_OUTCOMES ? PITCH_OUTCOMES[r.outcome as PitchOutcome] : "No reply yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-fg-subtle">Source: our outreach log, delivery reports from our email provider and replies read from our inbox. Curators decide themselves whether to add a song.</p>
    </div>
  );
}
