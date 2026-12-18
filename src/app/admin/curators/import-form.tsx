"use client";
import { useActionState } from "react";
import { importCurators } from "@/actions/curators";
import { Field, FormMessage, Input, SubmitButton, type FormState } from "@/components/ui/form";
import { CheckboxGrid, COUNTRY_OPTIONS, GENRE_OPTIONS } from "./fields";

export function ImportForm() {
  const [state, action] = useActionState<FormState, FormData>(importCurators, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="CSV file" name="file" error={e.file} hint="The playlists.csv from the Playlist Finder works as is. Rows without an email address or marked as paid are skipped.">
        <Input name="file" type="file" accept=".csv,text/csv" error={e.file} />
      </Field>
      <div className="grid gap-5 lg:grid-cols-2">
        <CheckboxGrid name="genres" label="Genres for these curators" hint="Optional. Empty means any genre." options={GENRE_OPTIONS} selected={[]} />
        <CheckboxGrid name="countries" label="Countries for these curators" hint="Optional. Empty means international." options={COUNTRY_OPTIONS} selected={[]} />
      </div>
      <SubmitButton variant="secondary" pendingLabel="Importing…">Import curators</SubmitButton>
    </form>
  );
}
