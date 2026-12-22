import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthCard } from "@/components/auth-card";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ package?: string; next?: string }> }) {
  const sp = await searchParams;
  const pkg = sp.package && /^[a-z0-9-]{1,40}$/.test(sp.package) ? sp.package : null;
  const next = sp.next ?? (pkg ? `/dashboard/campaigns/new?package=${pkg}` : undefined);
  // Already signed in: go straight on.
  if (await getCurrentUser()) redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
  return (
    <AuthCard
      title="Create your artist account"
      subtitle="Free to create, no card needed. You only pay the service fee when you submit a campaign."
      footer={<>Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="text-fg underline underline-offset-2">Sign in</Link></>}
    >
      <RegisterForm next={next} />
    </AuthCard>
  );
}
