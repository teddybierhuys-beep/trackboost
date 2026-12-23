"use client";
import { useActionState, useState } from "react";
import { createOwnReleaseAction } from "@/actions/own-release";
import { Field, FormMessage, Input, Select, SubmitButton, type FormState } from "@/components/ui/form";
import { COUNTRIES, GENRES } from "@/lib/constants";

/** Countries shown as quick picks; anything else can be added from the list. */
const QUICK = ["NL", "BE", "DE", "GB", "US", "FR", "ES", "IT", "SE", "NO", "DK", "CA"];

export function OwnReleaseForm({ defaultGenre, defaultCountries, spotify }: { defaultGenre: string; defaultCountries: string[]; spotify: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(createOwnReleaseAction, null);
  const v = state?.values;
  const [picked, setPicked] = useState<string[]>(v?.targetCountries ? String(v.targetCountries).split(",").filter(Boolean) : defaultCountries);
  const shown = [...QUICK, ...picked.filter((c) => !QUICK.includes(c))];
  const toggle = (c: string) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const askTitle = !spotify || Boolean(state?.errors?.name || state?.errors?.artistName);

  return (
    <form action={action} className="max-w-xl space-y-5">
      <FormMessage state={state} />
      <Field label="Spotify track link" name="spotifyTrackUrl" error={state?.errors?.spotifyTrackUrl} hint="Title and artist are taken from Spotify.">
        <Input id="spotifyTrackUrl" name="spotifyTrackUrl" required defaultValue={v?.spotifyTrackUrl ?? ""} placeholder="https://open.spotify.com/track/…" error={state?.errors?.spotifyTrackUrl} />
      </Field>
      <Field label="Genre" name="genre" error={state?.errors?.genre}>
        <Select id="genre" name="genre" required defaultValue={v?.genre ?? defaultGenre} error={state?.errors?.genre}>
          <option value="">Choose a genre</option>
          {GENRES.map((g) => <option key={g}>{g}</option>)}
        </Select>
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-medium text-fg">Countries</legend>
        <div className="flex flex-wrap gap-2">
          {shown.map((c) => (
            <label key={c} className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${picked.includes(c) ? "border-violet-500 bg-violet-500/15 text-fg" : "border-white/10 text-fg-muted hover:border-white/25"}`}>
              <input type="checkbox" name="targetCountries" value={c} checked={picked.includes(c)} onChange={() => toggle(c)} className="sr-only" />
              {COUNTRIES[c]}
            </label>
          ))}
          <select aria-label="Add another country" value="" onChange={(e) => { if (e.target.value) toggle(e.target.value); }} className="h-7 rounded-full border border-white/10 bg-ink-900 px-2 text-xs text-fg-muted">
            <option value="">+ other country</option>
            {Object.entries(COUNTRIES).filter(([c]) => !shown.includes(c)).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </div>
        {state?.errors?.targetCountries && <p className="text-xs text-danger">{state.errors.targetCountries}</p>}
      </fieldset>
      {askTitle && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Track title" name="name" error={state?.errors?.name}><Input id="name" name="name" defaultValue={v?.name ?? ""} error={state?.errors?.name} /></Field>
          <Field label="Artist" name="artistName" error={state?.errors?.artistName}><Input id="artistName" name="artistName" defaultValue={v?.artistName ?? ""} error={state?.errors?.artistName} /></Field>
        </div>
      )}
      <SubmitButton pendingLabel="Creating and finding curators… (up to a minute)">Create and find curators</SubmitButton>
    </form>
  );
}
