import { ArrowRight, Ban, Check, ShieldCheck, LineChart, Wallet, Target, LayoutDashboard, Users } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { FaqList } from "@/components/site/faq";
import { FaqJsonLd, OrganizationJsonLd } from "@/components/site/json-ld";
import { env } from "@/lib/env";
import { HeroVisual } from "@/components/site/hero-visual";
import { PricingCards } from "@/components/site/pricing-cards";
import { ServiceIcon } from "@/components/site/service-icon";
import { getContent } from "@/lib/content";
import { getActivePackages } from "@/lib/packages";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

const BENEFIT_ICONS = [Wallet, LineChart, ShieldCheck, Target, LayoutDashboard, Users];

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [{ home, services, faqs, pricing }, pkgs] = await Promise.all([
    getContent("home", "services", "faqs", "pricing"),
    getActivePackages(),
  ]);

  return (
    <>
      <OrganizationJsonLd url={env().APP_URL} />
      {sp["account-deleted"] && (
        <p role="status" className="container-page mt-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Your account has been deleted. We&apos;ve sent a confirmation to your email address.</p>
      )}
      <FaqJsonLd faqs={faqs} />
      {/* 1. Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="container-page grid items-center gap-14 pb-20 pt-16 sm:pt-24 lg:grid-cols-[1.1fr_1fr] lg:pb-28">
          <div className="animate-fade-up">
            <p className="eyebrow">{home.heroEyebrow}</p>
            <h1 className="mt-5 text-[40px] font-semibold leading-[1.05] text-fg sm:text-5xl lg:text-[56px]">
              <span className="text-gradient">{home.heroTitle}</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-8 text-fg-muted">{home.heroSubtitle}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/register" size="lg">{home.ctaPrimary} <ArrowRight className="h-4 w-4" /></ButtonLink>
              <ButtonLink href="/services" size="lg" variant="secondary">{home.ctaSecondary}</ButtonLink>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-fg-muted">
              {["No bots or fake streams", "No paid placements", "Costs shown up front"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-violet-400" />{t}</li>
              ))}
            </ul>
          </div>
          <div className="animate-fade-up [animation-delay:120ms]"><HeroVisual /></div>
        </div>
      </section>

      {/* 2. How our promotion works */}
      <section id="how-it-works" className="scroll-mt-16 border-y border-white/[0.06] bg-ink-900/60">
        <div className="container-page grid gap-12 py-20 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-4 text-3xl font-semibold text-fg sm:text-[34px]">{home.howTitle}</h2>
            <p className="mt-5 text-[15px] leading-7 text-fg-muted">{home.howText}</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2">
            <div className="bg-ink-850 p-6">
              <h3 className="text-sm font-semibold text-fg">What we do</h3>
              <ul className="mt-4 space-y-3 text-sm text-fg-muted">
                {["Targeted ads on social platforms", "Discovery campaigns for new listeners", "Honest pitching to independent curators", "Clear reports with verified numbers"].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="bg-ink-850 p-6">
              <h3 className="text-sm font-semibold text-fg">What we never do</h3>
              <ul className="mt-4 space-y-3 text-sm text-fg-muted">
                {["Sell or guarantee streams", "Use bots or fake listeners", "Pay curators for placements", "Hide costs or invent statistics"].map((t) => (
                  <li key={t} className="flex gap-2.5"><Ban className="mt-0.5 h-4 w-4 shrink-0 text-danger/80" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Services */}
      <section className="container-page py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="eyebrow">Services</p>
            <h2 className="mt-4 text-3xl font-semibold text-fg sm:text-[34px]">Everything a release needs to be heard</h2>
          </div>
          <Link href="/services" className="flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">All service details <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <Link key={s.slug} href={`/services#${s.slug}`} className="group">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400 ring-1 ring-inset ring-violet-500/20">
                <ServiceIcon slug={s.slug} />
              </div>
              <h3 className="mt-4 font-semibold text-fg group-hover:text-violet-400">{s.title}</h3>
              <p className="mt-2 text-sm leading-6 text-fg-muted">{s.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Process */}
      <section className="border-y border-white/[0.06] bg-ink-900/60">
        <div className="container-page py-24">
          <p className="eyebrow">Campaign process</p>
          <h2 className="mt-4 max-w-xl text-3xl font-semibold text-fg sm:text-[34px]">From submission to results in three steps</h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            {[
              ["Submit your track", "Create an account, choose a package and tell us about your track, audience and goals. Takes about five minutes."],
              ["We review and plan", "Your campaign manager reviews the music, confirms the plan and dates, and agrees any advertising budget with you."],
              ["Launch and follow along", "We run the campaign. You follow status, updates and verified results in your dashboard, and receive a final report."],
            ].map(([title, text], i) => (
              <li key={title} className="relative">
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm text-violet-400">0{i + 1}</span>
                  <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-fg">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-fg-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5. Pricing */}
      <section className="container-page py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h2 className="mt-4 text-3xl font-semibold text-fg sm:text-[34px]">Simple packages, transparent costs</h2>
          <p className="mt-4 text-[15px] leading-7 text-fg-muted">{pricing.intro}</p>
        </div>
        <div className="mt-14"><PricingCards packages={pkgs} /></div>
        <p className="mx-auto mt-8 max-w-3xl text-center text-[13px] leading-6 text-fg-subtle">{pricing.adSpendNote} {pricing.disclaimer}</p>
      </section>

      {/* 6. Benefits */}
      <section className="border-y border-white/[0.06] bg-ink-900/60">
        <div className="container-page py-24">
          <p className="eyebrow">Why TrackBoost</p>
          <h2 className="mt-4 max-w-xl text-3xl font-semibold text-fg sm:text-[34px]">Promotion you can explain to anyone</h2>
          <div className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {home.benefits.map((b, i) => {
              const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length];
              return (
                <div key={b.title} className="border-l border-white/10 pl-5">
                  <Icon className="h-5 w-5 text-violet-400" aria-hidden />
                  <h3 className="mt-4 font-semibold text-fg">{b.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-fg-muted">{b.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="container-page grid scroll-mt-20 gap-12 py-24 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-4 text-3xl font-semibold text-fg sm:text-[34px]">Questions, answered honestly</h2>
          <p className="mt-4 text-sm text-fg-muted">Something else? <Link href="/contact" className="text-fg underline underline-offset-2">Contact us</Link>. Questions about costs? See <Link href="/pricing" className="text-fg underline underline-offset-2">pricing</Link>.</p>
        </div>
        <FaqList faqs={faqs} />
      </section>

      {/* 8. Final CTA */}
      <section className="container-page pb-24">
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-850 px-6 py-16 text-center sm:px-16">
          <div className="absolute inset-0 -z-0 bg-[radial-gradient(60%_80%_at_50%_120%,rgb(117_82_245/0.35),transparent)]" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold text-fg sm:text-[34px]">{home.finalTitle}</h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-fg-muted">{home.finalText}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink href="/register" size="lg">{home.ctaPrimary} <ArrowRight className="h-4 w-4" /></ButtonLink>
              <ButtonLink href="/pricing" size="lg" variant="secondary">See pricing</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
