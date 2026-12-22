"use client";
import Link from "next/link";
import { useActionState } from "react";
import { login } from "@/actions/auth";
import { Field, FormMessage, Input, PasswordInput, SubmitButton, type FormState } from "@/components/ui/form";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, notice ? { ok: true, message: notice } : null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" name="email" error={e.email}>
        <Input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} error={e.email} required autoFocus />
      </Field>
      <Field label="Password" name="password" error={e.password}>
        <PasswordInput name="password" autoComplete="current-password" error={e.password} required />
      </Field>
      <div className="flex justify-end -mt-2">
        <Link href="/forgot-password" prefetch={false} className="text-[13px] text-fg-muted hover:text-fg">Forgot your password?</Link>
      </div>
      <SubmitButton className="w-full" pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
