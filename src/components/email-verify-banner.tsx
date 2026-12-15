"use client";
import { MailWarning } from "lucide-react";
import { useActionState } from "react";
import { resendVerification } from "@/actions/auth";
import type { FormState } from "@/components/ui/form";

export function EmailVerifyBanner({ verified, email }: { verified: boolean; email: string }) {
  const [state, action, pending] = useActionState<FormState>(resendVerification, null);
  if (verified) return null;
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
        <div className="text-sm">
          <p className="font-medium text-fg">Confirm your email address</p>
          <p className="mt-0.5 text-fg-muted">{state?.message ?? <>We sent a link to <span className="text-fg">{email}</span>. You need to confirm it before submitting a campaign.</>}</p>
        </div>
      </div>
      <form action={action}>
        <button disabled={pending} className="h-8 shrink-0 rounded-lg border border-white/10 px-3 text-[13px] text-fg hover:bg-white/5 disabled:opacity-50">{pending ? "Sending…" : "Resend email"}</button>
      </form>
    </div>
  );
}
