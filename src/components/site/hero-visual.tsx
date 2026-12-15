import { Check } from "lucide-react";

/**
 * Illustration of the product, not data: it shows how a campaign moves
 * through review and how every metric is labelled with its source.
 */
export function HeroVisual() {
  const steps = [
    { label: "Submitted", done: true },
    { label: "Under review", done: true },
    { label: "Approved", done: true },
    { label: "In progress", active: true },
    { label: "Completed" },
  ];
  const sources = [
    { label: "Advertising impressions", src: "Ad platform", tone: "bg-violet-500" },
    { label: "Ad clicks & CTR", src: "Ad platform", tone: "bg-violet-500" },
    { label: "Advertising spend", src: "Entered by your manager", tone: "bg-blue-500" },
    { label: "Spotify profile visits", src: "Only shown when verified", tone: "bg-white/25" },
  ];
  return (
    <div className="relative" aria-label="Illustration of a TrackBoost campaign" role="img">
      <div className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(117_82_245/0.28),transparent)] blur-2xl" />
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-[conic-gradient(from_200deg,#7552f5,#5aa8ff,#2a2635,#7552f5)]" />
            <div>
              <div className="text-sm font-medium text-fg">Your next single</div>
              <div className="font-mono text-[11px] text-fg-subtle">TB-EXAMPLE · Growth</div>
            </div>
          </div>
          <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-400 ring-1 ring-inset ring-violet-500/25">In progress</span>
        </div>
        <div className="px-5 py-5">
          <ol className="flex items-center">
            {steps.map((s, i) => (
              <li key={s.label} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-2">
                  <span className={
                    "flex h-6 w-6 items-center justify-center rounded-full text-[10px] " +
                    (s.done ? "bg-violet-600 text-white" : s.active ? "bg-ink-950 ring-2 ring-violet-500" : "bg-ink-700 ring-1 ring-white/10")
                  }>
                    {s.done && <Check className="h-3.5 w-3.5" />}
                    {s.active && <span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" />}
                  </span>
                  <span className="hidden text-[10px] text-fg-subtle sm:block">{s.label}</span>
                </div>
                {i < steps.length - 1 && <span className={"mx-1 mb-0 h-px flex-1 sm:mb-5 " + (s.done ? "bg-violet-600" : "bg-white/10")} />}
              </li>
            ))}
          </ol>
          <div className="mt-6 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-subtle">Reporting, labelled by source</div>
          <ul className="mt-3 divide-y divide-white/[0.05] rounded-lg border border-white/[0.06] bg-ink-900/60">
            {sources.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-[13px]">
                <span className="text-fg">{s.label}</span>
                <span className="flex items-center gap-2 text-fg-muted"><span className={"h-1.5 w-1.5 rounded-full " + s.tone} />{s.src}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
