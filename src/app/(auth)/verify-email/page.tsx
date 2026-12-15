import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Confirm your email address" subtitle="One click and you're ready to submit campaigns.">
      {token ? <ConfirmForm token={token} /> : <p className="text-sm text-fg-muted">This link is incomplete. <Link href="/dashboard" className="text-fg underline">Go to your dashboard</Link> to request a new one.</p>}
    </AuthCard>
  );
}
