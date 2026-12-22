"use client";
import { useActionState } from "react";
import { changePassword, deleteAccount, updateProfile } from "@/actions/profile";
import { Field, FormMessage, Input, PasswordInput, Select, SubmitButton, Textarea, type FormState } from "@/components/ui/form";
import { COUNTRIES, GENRES } from "@/lib/constants";

type Profile = { artistName: string; country: string; genre: string; spotifyUrl: string; instagramUrl: string; tiktokUrl: string; bio: string };

export function ProfileForm({ profile, email, verified }: { profile: Profile; email: string; verified?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateProfile, null);
  const e = state?.errors ?? {};
  const v = (state?.values as Profile | undefined) ?? profile;
  return (
    <form action={action} className="space-y-5" noValidate key={JSON.stringify(v)}>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Artist name" name="artistName" error={e.artistName}><Input name="artistName" defaultValue={v.artistName} error={e.artistName} maxLength={80} /></Field>
        <Field label="Email" name="email" hint={<>{verified ? <span className="text-success">Confirmed.</span> : <span className="text-warning">Not confirmed yet.</span>} Contact us to change the email of your account.</>}><Input name="email" value={email} disabled readOnly /></Field>
        <Field label="Country" name="country" error={e.country} optional>
          <Select name="country" defaultValue={v.country} error={e.country}><option value="">Not set</option>{Object.entries(COUNTRIES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select>
        </Field>
        <Field label="Music genre" name="genre" error={e.genre} optional>
          <Select name="genre" defaultValue={v.genre} error={e.genre}><option value="">Not set</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</Select>
        </Field>
      </div>
      <Field label="Spotify artist URL" name="spotifyUrl" error={e.spotifyUrl} optional><Input name="spotifyUrl" inputMode="url" placeholder="https://open.spotify.com/artist/…" defaultValue={v.spotifyUrl} error={e.spotifyUrl} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Instagram URL" name="instagramUrl" error={e.instagramUrl} optional><Input name="instagramUrl" inputMode="url" placeholder="https://instagram.com/…" defaultValue={v.instagramUrl} error={e.instagramUrl} /></Field>
        <Field label="TikTok URL" name="tiktokUrl" error={e.tiktokUrl} optional><Input name="tiktokUrl" inputMode="url" placeholder="https://tiktok.com/@…" defaultValue={v.tiktokUrl} error={e.tiktokUrl} /></Field>
      </div>
      <Field label="Profile description" name="bio" error={e.bio} optional><Textarea name="bio" defaultValue={v.bio} error={e.bio} maxLength={1000} placeholder="A few sentences about you and your music." /></Field>
      <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(changePassword, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="Current password" name="currentPassword" error={e.currentPassword}><PasswordInput name="currentPassword" autoComplete="current-password" error={e.currentPassword} /></Field>
      <Field label="New password" name="newPassword" error={e.newPassword} hint="At least 10 characters, with a letter and a number."><PasswordInput name="newPassword" autoComplete="new-password" error={e.newPassword} showRules /></Field>
      <SubmitButton variant="secondary" pendingLabel="Saving…">Change password</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState<FormState, FormData>(deleteAccount, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your password" name="password" error={e.password}><Input name="password" type="password" autoComplete="current-password" error={e.password} /></Field>
        <Field label='Type "DELETE" to confirm' name="confirm" error={e.confirm}><Input name="confirm" autoComplete="off" error={e.confirm} /></Field>
      </div>
      <SubmitButton variant="danger" pendingLabel="Deleting…">Permanently delete my account</SubmitButton>
    </form>
  );
}
