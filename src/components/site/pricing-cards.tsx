import clsx from "clsx";
import { Check } from "lucide-react";
import type { Package } from "@/db/schema";
import { ButtonLink } from "@/components/ui/button";
import { money } from "@/lib/format";
import { OUTREACH_MIN_CURATORS } from "@/lib/constants";

export function PricingCards({ packages, ctaHref = "/register" }: { packages: Package[]; ctaHref?: string }) {
  if (packages.length === 0) {
    return <p className="text-center text-sm text-fg-muted">Packages will be available soon.</p>;
  }
  return (
    <div className={clsx("grid gap-5", packages.length >= 4 ? "md:grid-cols-2 xl:grid-cols-4" : packages.length === 3 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
      {packages.map((p) => (
        <div
          key={p.id}
          className={clsx(
            "relative flex flex-col rounded-2xl border p-7",
            p.isHighlighted
              ? "border-violet-500/40 bg-[linear-gradient(180deg,rgb(117_82_245/0.12),rgb(17_16_23)_40%)] shadow-[0_24px_60px_-30px_rgb(117_82_245/0.6)]"
              : "border-white/[0.07] bg-ink-850",
          )}
        >
          {p.isHighlighted && (
            <span className="absolute -top-3 left-7 rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
              Most chosen
            </span>
          )}
          <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-fg-muted">{p.name}</h3>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="text-4xl font-semibold tracking-tight text-fg tabular-nums">{money(p.priceCents, p.currency)}</span>
            <span className="text-sm text-fg-subtle">one-off service fee</span>
          </div>
          {p.tagline && <p className="mt-3 text-sm leading-6 text-fg-muted">{p.tagline}</p>}
          <ul className="mt-6 space-y-3 border-t border-white/[0.06] pt-6">
            {p.features.map((f) => (
              <li key={f} className="flex gap-3 text-sm text-fg">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-6 rounded-lg bg-white/[0.03] px-3 py-2.5 text-xs leading-5 text-fg-muted">
            {p.kind === "outreach"
              ? `No ads, no ad budget. Money back if we contact fewer than ${OUTREACH_MIN_CURATORS} curators. Curators decide themselves; placements are never guaranteed.`
              : <>{p.adSpendIncluded ? "Advertising spend included" : "Advertising spend not included"}{p.adSpendNote ? ` — ${p.adSpendNote}` : "."}</>}
          </p>
          <div className="mt-auto pt-7">
            <ButtonLink href={`${ctaHref}${ctaHref.includes("?") ? "&" : "?"}package=${p.slug}`} variant={p.isHighlighted ? "primary" : "secondary"} className="w-full">
              Choose {p.name.charAt(0) + p.name.slice(1).toLowerCase()}
            </ButtonLink>
          </div>
        </div>
      ))}
    </div>
  );
}
