import { COMPANY, companyAddress } from "@/lib/company";
import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";

const cols = [
  { title: "Platform", links: [["Services", "/services"], ["Pricing", "/pricing"], ["Start a campaign", "/register"], ["Sign in", "/login"]] },
  { title: "Company", links: [["About", "/about"], ["Contact", "/contact"]] },
  { title: "Legal", links: [["Privacy policy", "/privacy"], ["Terms & conditions", "/terms"], ["Cookie policy", "/cookies"]] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-ink-950">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5 font-semibold text-fg"><LogoMark /> TrackBoost</div>
          <p className="mt-4 text-sm leading-6 text-fg-muted">
            Professional music promotion for independent artists. Real listeners, transparent costs, verified reporting.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="text-[13px] font-medium text-fg">{c.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}><Link href={href} className="text-sm text-fg-muted transition-colors hover:text-fg">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-fg-subtle sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} TrackBoost, a trade name of {COMPANY.legalName}, {companyAddress} · KvK {COMPANY.kvk} · VAT {COMPANY.vat}. All rights reserved.</p>
          <p>We never sell streams, use bots or pay for playlist placements.</p>
        </div>
      </div>
    </footer>
  );
}
