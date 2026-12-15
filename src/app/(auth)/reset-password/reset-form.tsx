"use client";
import { useActionState } from "react";
import { resetPassword } from "@/actions/auth";
import { Field, FormMessage, Input, SubmitButton, type FormState } from "@/components/ui/form";

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPassword, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" error={e.password} hint="At least 10 characters, with a letter and a number.">
        <Input name="password" type="password" autoComplete="new-password" error={e.password} required autoFocus />
      </Field>
      <Field label="Confirm new password" name="confirmPassword" error={e.confirmPassword}>
        <Input name="confirmPassword" type="password" autoComplete="new-password" error={e.confirmPassword} required />
      </Field>
      <SubmitButton className="w-full" pendingLabel="Saving…">Set new password</SubmitButton>
    </form>
  );
}
