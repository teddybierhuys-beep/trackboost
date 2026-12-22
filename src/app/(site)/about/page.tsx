import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { ButtonLink } from "@/components/ui/button";
import { PageIntro } from "@/components/site/page-intro";
import { getContent } from "@/lib/content";

export const metadata: Metadata = {
  title: "About",
  description: "Why TrackBoost exists: transparent, platform-safe music promotion for independent artists, run by a team that never sells streams.",
  alternates: { canonical: "/about" },
};
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { about } = await getContent("about");
  return (
    <>
      <PageIntro eyebrow="About TrackBoost" title="Honest promotion for independent music" text={about.mission} />
      <div className="container-page py-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <h2 className="text-2xl font-semibold text-fg">Our approach</h2>
          <p className="text-[17px] leading-8 text-fg-muted">{about.approach}</p>
        </div>
        <div className="mt-20 border-t border-white/[0.07] pt-16">
          <h2 className="text-2xl font-semibold text-fg">What we stand for</h2>
          <div className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {about.values.map((v, i) => (
              <div key={v.title} className="flex gap-5">
                <span className="font-mono text-sm text-violet-400">0{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-fg">{v.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-fg-muted">{v.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-16 max-w-2xl text-sm leading-6 text-fg-muted">
          TrackBoost is run by {COMPANY.legalName} from {COMPANY.city}, {COMPANY.country} (KvK {COMPANY.kvk}). Questions? Email{" "}
          <a href={`mailto:${COMPANY.email}`} className="text-fg underline underline-offset-2">{COMPANY.email}</a>.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/register">Start your campaign</ButtonLink>
          <ButtonLink href="/contact" variant="secondary">Get in touch</ButtonLink>
        </div>
      </div>
    </>
  );
}
