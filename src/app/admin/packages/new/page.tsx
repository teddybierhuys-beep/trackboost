import Link from "next/link";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { PackageForm } from "../package-form";

export default async function NewPackage() {
  await requireAdmin();
  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/packages" className="hover:text-fg">Packages</Link>} title="New package" />
      <Section className="max-w-3xl">
        <PackageForm p={{ name: "", slug: "", tagline: "", price: "", features: "", adSpendIncluded: false, adSpendNote: "Ad budget is agreed with you separately before launch.", durationDays: 28, isActive: false, isHighlighted: false, sortOrder: 10 }} />
      </Section>
    </>
  );
}
