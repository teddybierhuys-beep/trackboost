import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Choose a new password" subtitle="After saving, you'll be signed out on all devices." footer={<Link href="/login" className="text-fg underline underline-offset-2">Back to sign in</Link>}>
      {token ? <ResetForm token={token} /> : <p className="text-sm text-fg-muted">This link is incomplete. <Link href="/forgot-password" className="text-fg underline">Request a new reset link</Link>.</p>}
    </AuthCard>
  );
}
