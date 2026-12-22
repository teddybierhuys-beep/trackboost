import { Info } from "lucide-react";
import type { Metadata } from "next";
import { FaqList } from "@/components/site/faq";
import { FaqJsonLd } from "@/components/site/json-ld";
import { PageIntro } from "@/components/site/page-intro";
import { PricingCards } from "@/components/site/pricing-cards";
import { getContent } from "@/lib/content";
import { getActivePackages } from "@/lib/packages";

export const metadata: Metadata = {
  title: "Pricing",
  description: "TrackBoost packages with a fixed service fee. Advertising spend is always shown separately. No hidden costs, no guaranteed streams.",
  alternates: { canonical: "/pricing" },
};
export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const [{ pricing, faqs }, pkgs] = await Promise.all([getContent("pricing", "faqs"), getActivePackages()]);
  return (
    <>
      <FaqJsonLd faqs={faqs} />
      <PageIntro eyebrow="Pricing" title="Clear packages. No hidden costs." text={pricing.intro} />
      <div className="container-page py-16">
        <PricingCards packages={pkgs} />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="flex gap-3.5 rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" aria-hidden />
            <div>
              <h2 className="text-sm font-semibold text-fg">About advertising spend</h2>
              <p className="mt-1.5 text-sm leading-6 text-fg-muted">{pricing.adSpendNote}</p>
            </div>
          </div>
          <div className="flex gap-3.5 rounded-xl border border-white/[0.08] bg-ink-850 p-5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-fg-muted" aria-hidden />
            <div>
              <h2 className="text-sm font-semibold text-fg">About results</h2>
              <p className="mt-1.5 text-sm leading-6 text-fg-muted">{pricing.disclaimer}</p>
            </div>
          </div>
        </div>
        <p className="mt-6 text-xs text-fg-subtle">Prices in euros, including VAT where applicable. Payments are processed securely by our payment provider; we never store card details.</p>
        <div className="mt-20 grid gap-12 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-2xl font-semibold text-fg">Pricing questions</h2>
          <FaqList faqs={faqs} />
        </div>
      </div>
    </>
  );
}
