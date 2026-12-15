import clsx from "clsx";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { getContent, type ContentKey } from "@/lib/content";
import { ContentEditor } from "./editor";

export const metadata: Metadata = { title: "Website content" };

const TABS: { key: ContentKey; label: string; page: string }[] = [
  { key: "home", label: "Homepage", page: "/" },
  { key: "services", label: "Services", page: "/services" },
  { key: "faqs", label: "FAQs", page: "/#faq" },
  { key: "pricing", label: "Pricing text", page: "/pricing" },
  { key: "about", label: "About", page: "/about" },
];

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const content = await getContent(tab.key);
  return (
    <>
      <PageHeader title="Website content" description="Edit the text on the public website. Package prices and features are edited under Packages." actions={<Link href={tab.page} target="_blank" className="text-[13px] text-fg-muted hover:text-fg">View page ↗</Link>} />
      <nav aria-label="Content sections" className="-mx-1 mb-5 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/content?tab=${t.key}`} aria-current={t.key === tab.key ? "page" : undefined} className={clsx("whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px]", t.key === tab.key ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg")}>{t.label}</Link>
        ))}
      </nav>
      <Section className="max-w-3xl">
        <ContentEditor key={tab.key} contentKey={tab.key} initial={JSON.parse(JSON.stringify(content[tab.key]))} />
      </Section>
    </>
  );
}
