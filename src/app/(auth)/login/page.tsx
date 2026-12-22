import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isStaff } from "@/lib/auth/guards";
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
  // Already signed in: skip the form.
  const user = await getCurrentUser();
  if (user) redirect(sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : isStaff(user) ? "/admin" : "/dashboard");
  return (
    <AuthCard
      title="Sign in to TrackBoost"
      subtitle="Manage your campaigns and follow your results."
      footer={<>New to TrackBoost? <Link href={sp.next ? `/register?next=${encodeURIComponent(sp.next)}` : "/register"} className="text-fg underline underline-offset-2">Create an account</Link></>}
    >
      <LoginForm next={sp.next} notice={notice ? NOTICES[notice] : undefined} />
    </AuthCard>
  );
}
