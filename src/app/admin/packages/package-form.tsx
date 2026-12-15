"use client";
import { useActionState } from "react";
import { savePackage } from "@/actions/admin";
import { Field, FormMessage, Input, SubmitButton, Textarea, type FormState } from "@/components/ui/form";

type P = { id?: string; name: string; slug: string; tagline: string; price: string; features: string; adSpendIncluded: boolean; adSpendNote: string; durationDays: number; isActive: boolean; isHighlighted: boolean; sortOrder: number };

export function PackageForm({ p }: { p: P }) {
  const [state, action] = useActionState<FormState, FormData>(savePackage, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {p.id && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Name" name="name" error={e.name}><Input name="name" defaultValue={p.name} error={e.name} /></Field>
        <Field label="Slug (URL)" name="slug" error={e.slug}><Input name="slug" defaultValue={p.slug} error={e.slug} /></Field>
        <Field label="Price (€)" name="price" error={e.price}><Input name="price" inputMode="decimal" defaultValue={p.price} error={e.price} /></Field>
      </div>
      <Field label="Tagline" name="tagline" error={e.tagline}><Input name="tagline" defaultValue={p.tagline} error={e.tagline} /></Field>
      <Field label="Included services (one per line)" name="features" error={e.features}><Textarea name="features" defaultValue={p.features} error={e.features} rows={6} /></Field>
      <label className="flex items-center gap-2.5 text-sm text-fg"><input type="checkbox" name="adSpendIncluded" defaultChecked={p.adSpendIncluded} className="h-4 w-4 accent-violet-600" /> Advertising spend is included in the price</label>
      <Field label="Advertising spend note" name="adSpendNote" error={e.adSpendNote} hint="Shown on every pricing card."><Input name="adSpendNote" defaultValue={p.adSpendNote} error={e.adSpendNote} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Typical duration (days)" name="durationDays" error={e.durationDays}><Input name="durationDays" type="number" defaultValue={p.durationDays} error={e.durationDays} /></Field>
        <Field label="Sort order" name="sortOrder" error={e.sortOrder}><Input name="sortOrder" type="number" defaultValue={p.sortOrder} error={e.sortOrder} /></Field>
      </div>
      <div className="flex flex-wrap gap-6 text-sm text-fg">
        <label className="flex items-center gap-2.5"><input type="checkbox" name="isActive" defaultChecked={p.isActive} className="h-4 w-4 accent-violet-600" /> Active</label>
        <label className="flex items-center gap-2.5"><input type="checkbox" name="isHighlighted" defaultChecked={p.isHighlighted} className="h-4 w-4 accent-violet-600" /> Highlight as “Most chosen”</label>
      </div>
      <SubmitButton pendingLabel="Saving…">Save package</SubmitButton>
    </form>
  );
}
