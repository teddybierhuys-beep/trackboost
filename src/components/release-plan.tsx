import Link from "next/link";
import { Check } from "lucide-react";
import { date } from "@/lib/format";
import { isFriday, nextFriday, releasePlan } from "@/lib/release-plan";

/** Release plan with concrete dates, or general tips when the release date is unknown. */
export function ReleasePlan({ releaseDate }: { releaseDate: string | null }) {
  if (!releaseDate) {
    return (
      <p className="text-sm text-fg-muted">
        Planning a new release? Read our <Link href="/guide" className="text-violet-400 hover:underline">release guide</Link>: when to pitch in Spotify for Artists, why Fridays, and what to do in the first days.
      </p>
    );
  }
  const steps = releasePlan(releaseDate);
  return (
    <div className="space-y-4">
      {!isFriday(releaseDate) && (
        <p className="rounded-lg border border-warning/25 bg-warning/10 px-3 py-2 text-xs text-warning">
          Your release date isn&apos;t a Friday. New-music playlists refresh on Fridays, so {date(nextFriday(releaseDate))} could work better.
        </p>
      )}
      <ol className="space-y-3" aria-label="Release plan">
        {steps.map((s) => (
          <li key={s.title} className="flex gap-3">
            <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${s.state === "done" ? "border-success/40 bg-success/15 text-success" : s.state === "now" ? "border-violet-500 bg-violet-500/20 text-violet-300" : "border-white/15 text-fg-subtle"}`}>
              {s.state === "done" ? <Check className="h-3 w-3" /> : "•"}
            </span>
            <div className="min-w-0 text-sm">
              <div className="font-medium text-fg">
                {s.title} <span className="font-normal text-fg-subtle">· {date(s.date)}{s.state === "now" ? " (now)" : ""}</span>
              </div>
              <p className="text-xs leading-5 text-fg-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-fg-subtle">Tips, not guarantees: results always depend on listeners and curators. <Link href="/guide" className="text-violet-400 hover:underline">Full release guide</Link></p>
    </div>
  );
}
