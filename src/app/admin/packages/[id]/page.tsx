import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { packages } from "@/db/schema";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { PackageForm } from "../package-form";

export default async function EditPackage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await db.select().from(packages).where(eq(packages.id, id));
  if (!p) notFound();
  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/packages" className="hover:text-fg">Packages</Link>} title={`Edit ${p.name}`} />
      <Section className="max-w-3xl">
        <PackageForm p={{ ...p, price: (p.priceCents / 100).toFixed(2), features: p.features.join("\n") }} />
      </Section>
    </>
  );
}
