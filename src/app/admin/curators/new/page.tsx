import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { CuratorForm } from "../curator-form";

export const metadata: Metadata = { title: "Add curator" };

export default async function NewCuratorPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/curators" className="hover:text-fg">Curators</Link>} title="Add curator" />
      <Section><CuratorForm c={{ name: "", email: "", playlistName: "", playlistUrl: "", submissionSource: "", genres: [], countries: [], followers: "", notes: "" }} /></Section>
    </>
  );
}
