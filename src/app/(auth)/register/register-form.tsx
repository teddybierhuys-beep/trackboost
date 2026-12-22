"use client";
import Link from "next/link";
import { useActionState } from "react";
import { register } from "@/actions/auth";
import { Field, FormMessage, Input, PasswordInput, SubmitButton, type FormState } from "@/components/ui/form";

export function RegisterForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(register, null);
  const e = state?.errors ?? {};
  const v = state?.values ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Artist name" name="artistName" error={e.artistName}>
        <Input name="artistName" autoComplete="nickname" defaultValue={v.artistName} error={e.artistName} required autoFocus />
      </Field>
      <Field label="Email" name="email" error={e.email}>
        <Input name="email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} required />
      </Field>
      <Field label="Password" name="password" error={e.password} hint="At least 10 characters, with a letter and a number.">
        <PasswordInput name="password" autoComplete="new-password" error={e.password} required showRules />
      </Field>
      <Field label="Confirm password" name="confirmPassword" error={e.confirmPassword}>
        <PasswordInput name="confirmPassword" autoComplete="new-password" error={e.confirmPassword} required />
      </Field>
      <div>
        <label className="flex items-start gap-3 text-[13px] leading-5 text-fg-muted">
          <input type="checkbox" name="acceptTerms" id="acceptTerms" aria-invalid={!!e.acceptTerms} aria-describedby={e.acceptTerms ? "acceptTerms-error" : undefined} className="mt-0.5 h-4 w-4 rounded border-white/20 bg-ink-900 accent-violet-600" />
          <span>I agree to the <Link href="/terms" target="_blank" className="text-fg underline underline-offset-2">terms</Link> and have read the <Link href="/privacy" target="_blank" className="text-fg underline underline-offset-2">privacy policy</Link>.</span>
        </label>
        {e.acceptTerms && <p id="acceptTerms-error" className="mt-1.5 text-xs text-danger">{e.acceptTerms}</p>}
      </div>
      <SubmitButton className="w-full" pendingLabel="Creating account…">Create account</SubmitButton>
    </form>
  );
}
