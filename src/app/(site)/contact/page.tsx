import { Building2, Clock, Mail, ShieldCheck } from "lucide-react";
import { COMPANY, companyAddress } from "@/lib/company";
import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { getCurrentUser } from "@/lib/auth/session";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about a release, a package or an existing campaign? Send the TrackBoost team a message. We usually reply within two working days.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const defaults = { name: user?.artistName ?? "", email: user?.email ?? "", subject: (sp.subject ?? "").slice(0, 150) };
  return (
    <>
      <PageIntro eyebrow="Contact" title="Talk to the TrackBoost team" text="Questions about a release, a package or an existing campaign? Send us a message." />
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.5fr_1fr]">
        <div className="card p-6 sm:p-8"><ContactForm defaults={defaults} /></div>
        <aside className="space-y-8">
          {[
            { icon: Clock, title: "Response time", text: "We usually reply within two working days." },
            { icon: Mail, title: "Prefer email?", text: "Write to info@trackboost.nl. For an existing campaign, mention its ID (e.g. TB-AB12CD) so we can find it quickly." },
            { icon: Building2, title: "Company details", text: `${COMPANY.legalName}, ${companyAddress}. KvK ${COMPANY.kvk}, VAT ${COMPANY.vat}.` },
            { icon: ShieldCheck, title: "Your data", text: "Messages are only used to answer you and are deleted when no longer needed." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-violet-400" aria-hidden />
              <div><h2 className="text-sm font-semibold text-fg">{title}</h2><p className="mt-1 text-sm leading-6 text-fg-muted">{text}</p></div>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}
