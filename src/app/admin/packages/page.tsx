import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { togglePackage } from "@/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { money } from "@/lib/format";
import { getAllPackages } from "@/lib/packages";

export const metadata: Metadata = { title: "Packages" };

export default async function PackagesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await getAllPackages();
  return (
    <>
      <PageHeader title="Packages" description="Prices and included services shown on the website and in campaign submission. Existing campaigns keep the price they were bought at." actions={<><ButtonLink href="/pricing" target="_blank" variant="ghost">View pricing page ↗</ButtonLink><ButtonLink href="/admin/packages/new"><Plus className="h-4 w-4" /> New package</ButtonLink></>} />
      {sp.saved && <p role="status" className="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">Package saved.</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        {list.map((p) => (
          <Section key={p.id} title={p.name} actions={p.isActive ? <Badge tone="success" dot>Active</Badge> : <Badge>Inactive</Badge>}>
            <div className="text-2xl font-semibold tabular-nums text-fg">{money(p.priceCents, p.currency)}</div>
            <p className="mt-1 text-xs text-fg-subtle">/{p.slug} · {p.durationDays} days · order {p.sortOrder}{p.isHighlighted ? " · highlighted" : ""}</p>
            <ul className="mt-4 list-disc space-y-1 pl-4 text-[13px] text-fg-muted">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <p className="mt-3 text-xs text-fg-subtle">{p.adSpendIncluded ? "Ad spend included" : "Ad spend separate"}</p>
            <div className="mt-5 flex gap-2">
              <ButtonLink href={`/admin/packages/${p.id}`} size="sm" variant="secondary">Edit</ButtonLink>
              <form action={togglePackage}><input type="hidden" name="id" value={p.id} /><Button size="sm" variant="ghost">{p.isActive ? "Deactivate" : "Activate"}</Button></form>
            </div>
          </Section>
        ))}
      </div>
      <p className="mt-6 text-xs text-fg-subtle">Inactive packages are hidden from the website and can&apos;t be chosen for new campaigns. <Link href="/pricing" className="underline">View pricing page</Link></p>
    </>
  );
}
