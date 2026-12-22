import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { PageIntro } from "@/components/site/page-intro";
import { ServiceIcon } from "@/components/site/service-icon";
import { getContent } from "@/lib/content";

export const metadata: Metadata = {
  title: "Services",
  description: "What TrackBoost does for a release: social advertising, discovery campaigns, honest curator outreach and verified reporting. No bots, no paid placements.",
  alternates: { canonical: "/services" },
};
export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const { services } = await getContent("services");
  return (
    <>
      <PageIntro
        eyebrow="Services"
        title="Legitimate music marketing, explained plainly"
        text="Every service below is delivered by people, on real platforms, with costs and results you can see. Here's exactly what you get."
      />
      <div className="container-page py-16">
        <nav aria-label="Services" className="mb-12 flex flex-wrap gap-2">
          {services.map((s) => (
            <a key={s.slug} href={`#${s.slug}`} className="rounded-full border border-white/10 px-3.5 py-1.5 text-[13px] text-fg-muted hover:border-white/20 hover:text-fg">{s.title}</a>
          ))}
        </nav>
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {services.map((s) => (
            <section key={s.slug} id={s.slug} className="grid scroll-mt-24 gap-8 py-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400 ring-1 ring-inset ring-violet-500/20">
                  <ServiceIcon slug={s.slug} />
                </div>
                <h2 className="mt-5 text-2xl font-semibold text-fg">{s.title}</h2>
                <p className="mt-3 text-[15px] leading-7 text-fg-muted">{s.description}</p>
                <Link href="/pricing" className="mt-5 inline-flex items-center gap-1.5 text-sm text-violet-400 hover:underline">See which packages include this <ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
              <div className="card p-6">
                <h3 className="text-[13px] font-medium uppercase tracking-[0.12em] text-fg-subtle">What you receive</h3>
                <ul className="mt-5 space-y-3.5">
                  {s.deliverables.map((d) => (
                    <li key={d} className="flex gap-3 text-[15px] text-fg"><Check className="mt-1 h-4 w-4 shrink-0 text-violet-400" aria-hidden />{d}</li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-2xl border border-white/[0.07] bg-ink-850 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-fg">Not sure which service fits?</h2>
            <p className="mt-1.5 text-sm text-fg-muted">Every package starts with a review of your music and goals. We&apos;ll recommend the right mix.</p>
          </div>
          <ButtonLink href="/pricing">Compare packages <ArrowRight className="h-4 w-4" /></ButtonLink>
        </div>
      </div>
    </>
  );
}
