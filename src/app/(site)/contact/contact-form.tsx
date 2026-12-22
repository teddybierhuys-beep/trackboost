"use client";
import { useActionState } from "react";
import { submitContact } from "@/actions/contact";
import { Field, FormMessage, Input, SubmitButton, Textarea, type FormState } from "@/components/ui/form";

export function ContactForm({ defaults }: { defaults?: Record<string, string> }) {
  const [state, action] = useActionState<FormState, FormData>(submitContact, null);
  const e = state?.errors ?? {};
  const v = state?.ok ? {} : state?.values ?? defaults ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" name="name" error={e.name}><Input name="name" autoComplete="name" defaultValue={v.name} error={e.name} required /></Field>
        <Field label="Email" name="email" error={e.email}><Input name="email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} required /></Field>
      </div>
      <Field label="Subject" name="subject" error={e.subject}><Input name="subject" defaultValue={v.subject} error={e.subject} required /></Field>
      <Field label="Message" name="message" error={e.message}><Textarea name="message" rows={6} defaultValue={v.message} error={e.message} required maxLength={5000} /></Field>
      <div aria-hidden className="absolute left-[-9999px]">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <p className="text-xs text-fg-subtle">We only use your details to answer your message. See our <a href="/privacy" className="underline underline-offset-2 hover:text-fg">privacy policy</a>.</p>
      <SubmitButton pendingLabel="Sending…">Send message</SubmitButton>
    </form>
  );
}
