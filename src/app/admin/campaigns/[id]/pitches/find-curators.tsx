"use client";
import { ExternalLink, Search } from "lucide-react";
import { useActionState, useState } from "react";
import { addFoundCuratorsAction, findCuratorsAction, type FinderState } from "@/actions/curator-finder";
import { FormMessage, SubmitButton } from "@/components/ui/form";

/** Search Spotify for curators who invite submissions, tick the good ones, add them and prepare emails. */
export function FindCurators({ campaignId, configured, defaultKeywords }: { campaignId: string; configured: boolean; defaultKeywords: string }) {
  const [state, search] = useActionState<FinderState, FormData>(findCuratorsAction, null);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const candidates = state?.candidates ?? [];

  if (!configured) {
    return (
      <p className="text-sm text-fg-muted">
        To search Spotify from here, add your Spotify app keys in Render as <code className="text-fg">SPOTIFY_CLIENT_ID</code> and{" "}
        <code className="text-fg">SPOTIFY_CLIENT_SECRET</code>. Until then you can still import the Finder&apos;s CSV under Curators.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <form action={search} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <input type="hidden" name="campaignId" value={campaignId} />
        <label className="flex-1 text-[13px] font-medium text-fg">
          Extra search words <span className="font-normal text-fg-subtle">(optional, separated by commas)</span>
          <input name="keywords" defaultValue={defaultKeywords} placeholder="e.g. nu disco, winter, melodic house" className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-ink-900 px-3.5 text-sm text-fg placeholder:text-fg-subtle focus:border-violet-500 focus:outline-none" />
        </label>
        <SubmitButton variant="secondary" pendingLabel="Searching Spotify… (up to a minute)"><Search className="h-4 w-4" /> Find curators</SubmitButton>
      </form>
      <p className="text-xs text-fg-subtle">Uses the official Spotify API (public data only). Shows only curators whose playlist description gives an email address and invites submissions. Anyone mentioning payment is left out.</p>
      {state && <FormMessage state={{ ok: state.ok, message: state.message }} />}
      {state?.rejected && Object.keys(state.rejected).length > 0 && (
        <details className="text-xs text-fg-subtle">
          <summary className="cursor-pointer">Why other playlists were left out</summary>
          <ul className="mt-2 space-y-0.5 pl-4">
            {Object.entries(state.rejected).sort((a, b) => b[1] - a[1]).map(([r, n]) => <li key={r}>{n} × {r}</li>)}
          </ul>
          {state.queries && <p className="mt-2">Searched for: {state.queries.join(" · ")}</p>}
        </details>
      )}
      {candidates.length > 0 && (
        <form action={addFoundCuratorsAction} className="space-y-3">
          <input type="hidden" name="campaignId" value={campaignId} />
          <ul className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07]">
            {candidates.map((c) => {
              const on = !unticked.has(c.playlistId);
              return (
                <li key={c.playlistId} className="flex gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Add ${c.playlistName}`}
                    checked={on}
                    onChange={() => setUnticked((s) => { const n = new Set(s); if (n.has(c.playlistId)) n.delete(c.playlistId); else n.add(c.playlistId); return n; })}
                    className="mt-1 h-4 w-4 accent-violet-600"
                  />
                  {on && <input type="hidden" name="candidate" value={JSON.stringify(c)} />}
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <a href={c.playlistUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-fg hover:text-violet-400">{c.playlistName} <ExternalLink className="inline h-3 w-3" /></a>
                      <span className="rounded-full bg-violet-500/15 px-2 text-[11px] tabular-nums text-violet-300">match {c.score}%</span>
                    </div>
                    <div className="text-xs text-fg-subtle">{c.curatorName} · {c.email} · {c.followers === null ? "followers unknown" : `${c.followers.toLocaleString("en")} followers`}</div>
                    <div className="mt-1 line-clamp-2 text-xs text-fg-muted">{c.description}</div>
                    {c.reasons.length > 0 && <div className="mt-1 text-[11px] text-fg-subtle">Why: {c.reasons.join(" · ")}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
          <SubmitButton pendingLabel="Adding…">Add {candidates.length - unticked.size} curator{candidates.length - unticked.size === 1 ? "" : "s"} and prepare emails</SubmitButton>
        </form>
      )}
    </div>
  );
}
