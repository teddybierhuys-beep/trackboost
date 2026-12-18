"use client";
import { useActionState } from "react";
import { saveCurator } from "@/actions/curators";
import { Field, FormMessage, Input, SubmitButton, Textarea, type FormState } from "@/components/ui/form";
import { CheckboxGrid, COUNTRY_OPTIONS, GENRE_OPTIONS } from "./fields";

export type CuratorValues = { id?: string; name: string; email: string; playlistName: string; playlistUrl: string; submissionSource: string; genres: string[]; countries: string[]; followers: string; notes: string };

export function CuratorForm({ c }: { c: CuratorValues }) {
  const [state, action] = useActionState<FormState, FormData>(saveCurator, null);
  const e = state?.errors ?? {};
  const v = (k: keyof CuratorValues) => (state?.values?.[k] as string | undefined) ?? (c[k] as string);
  const list = (k: "genres" | "countries") => (state?.values?.[k] !== undefined ? String(state.values[k]).split(",").filter(Boolean) : c[k]);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Curator name" name="name" error={e.name}><Input name="name" defaultValue={v("name")} error={e.name} /></Field>
        <Field label="Email address" name="email" error={e.email} hint="Only an address the curator published themselves."><Input name="email" type="email" defaultValue={v("email")} error={e.email} /></Field>
        <Field label="Playlist name" name="playlistName" error={e.playlistName}><Input name="playlistName" defaultValue={v("playlistName")} error={e.playlistName} /></Field>
        <Field label="Spotify playlist link" name="playlistUrl" error={e.playlistUrl}><Input name="playlistUrl" inputMode="url" placeholder="https://open.spotify.com/playlist/…" defaultValue={v("playlistUrl")} error={e.playlistUrl} /></Field>
      </div>
      <Field label="Where do they ask for submissions?" name="submissionSource" error={e.submissionSource} hint="E.g. the playlist description text or a link to their submission page. We only pitch curators who publicly invite submissions, and never pay for placement.">
        <Input name="submissionSource" defaultValue={v("submissionSource")} error={e.submissionSource} />
      </Field>
      <Field label="Followers on Spotify (optional)" name="followers" error={e.followers} hint="As shown on Spotify. Leave empty if you don't know."><Input name="followers" inputMode="numeric" defaultValue={v("followers")} error={e.followers} /></Field>
      <CheckboxGrid name="genres" label="Genres" hint="Leave all empty if the curator accepts any genre." options={GENRE_OPTIONS} selected={list("genres")} error={e.genres} />
      <CheckboxGrid name="countries" label="Countries" hint="Leave all empty if the playlist is international." options={COUNTRY_OPTIONS} selected={list("countries")} error={e.countries} />
      <Field label="Internal notes" name="notes" error={e.notes}><Textarea name="notes" rows={3} defaultValue={v("notes")} error={e.notes} /></Field>
      <SubmitButton pendingLabel="Saving…">Save curator</SubmitButton>
    </form>
  );
}
