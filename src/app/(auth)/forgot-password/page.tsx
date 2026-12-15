"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";
import { AuthCard } from "@/components/auth-card";
import { Field, FormMessage, Input, SubmitButton, type FormState } from "@/components/ui/form";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, null);
  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your email and we'll send you a link to choose a new password."
      footer={<Link href="/login" className="text-fg underline underline-offset-2">Back to sign in</Link>}
    >
      <form action={action} className="space-y-5" noValidate>
        <FormMessage state={state} />
        {!state?.ok && (
          <>
            <Field label="Email" name="email" error={state?.errors?.email}>
              <Input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} error={state?.errors?.email} required autoFocus />
            </Field>
            <SubmitButton className="w-full" pendingLabel="Sending…">Send reset link</SubmitButton>
          </>
        )}
      </form>
    </AuthCard>
  );
}
