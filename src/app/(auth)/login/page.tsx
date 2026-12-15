import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  reset: "Your password has been changed. Sign in with your new password.",
  verified: "Your email is confirmed. Sign in to continue.",
  signedout: "You've been signed out.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = Object.keys(NOTICES).find((k) => sp[k]);
  return (
    <AuthCard
      title="Sign in to TrackBoost"
      subtitle="Manage your campaigns and follow your results."
      footer={<>New to TrackBoost? <Link href="/register" className="text-fg underline underline-offset-2">Create an account</Link></>}
    >
      <LoginForm next={sp.next} notice={notice ? NOTICES[notice] : undefined} />
    </AuthCard>
  );
}
