"use client";
import { useActionState } from "react";
import { confirmEmail } from "@/actions/auth";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui/form";

/** Confirmation needs a click, so email link scanners can't use up the token. */
export function ConfirmForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(confirmEmail, null);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="w-full" pendingLabel="Confirming…">Confirm my email address</SubmitButton>
    </form>
  );
}
