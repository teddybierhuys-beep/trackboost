"use client";
import { useActionState, useRef, useEffect } from "react";
import { addCampaignUpdate, addMetrics, changeCampaignStatus, updateCampaignPlan } from "@/actions/admin";
import { Field, FormMessage, Input, Select, SubmitButton, Textarea, type FormState } from "@/components/ui/form";
import { CAMPAIGN_STATUSES, STATUS_LABEL } from "@/lib/constants";

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function QuickDecision({ campaignId }: { campaignId: string }) {
  const [state, action] = useActionState<FormState, FormData>(changeCampaignStatus, null);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="campaignId" value={campaignId} />
      <input type="hidden" name="notify" value="on" />
      <Textarea name="note" placeholder="Optional message to the artist (e.g. reason for rejection)" className="min-h-20" maxLength={2000} />
      <div className="flex gap-2">
        <SubmitButton name="status" value="approved" pendingLabel="Saving…">Approve</SubmitButton>
        <SubmitButton name="status" value="rejected" variant="danger" pendingLabel="Saving…">Reject</SubmitButton>
        <SubmitButton name="status" value="under_review" variant="secondary" pendingLabel="Saving…">Mark under review</SubmitButton>
      </div>
    </form>
  );
}

export function StatusForm({ campaignId, status }: { campaignId: string; status: string }) {
  const [state, action] = useActionState<FormState, FormData>(changeCampaignStatus, null);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="campaignId" value={campaignId} />
      <Field label="New status" name="status">
        <Select name="status" defaultValue={status}>
          {CAMPAIGN_STATUSES.filter((s) => s !== "draft").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </Select>
      </Field>
      <Field label="Message to the artist" name="note" optional><Textarea name="note" className="min-h-20" maxLength={2000} /></Field>
      <label className="flex items-center gap-2.5 text-sm text-fg-muted"><input type="checkbox" name="notify" defaultChecked className="h-4 w-4 accent-violet-600" /> Email the artist about this change</label>
      <SubmitButton variant="secondary" pendingLabel="Saving…">Update status</SubmitButton>
    </form>
  );
}

export function PlanForm({ campaignId, managers, managerId, startDate, endDate, progress }: { campaignId: string; managers: { id: string; email: string }[]; managerId: string; startDate: string; endDate: string; progress: number }) {
  const [state, action] = useActionState<FormState, FormData>(updateCampaignPlan, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="campaignId" value={campaignId} />
      <Field label="Campaign manager" name="managerId" error={e.managerId}>
        <Select name="managerId" defaultValue={managerId} error={e.managerId}>
          <option value="">Unassigned</option>
          {managers.map((m) => <option key={m.id} value={m.id}>{m.email}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start date" name="startDate" error={e.startDate}><Input type="date" name="startDate" defaultValue={startDate} error={e.startDate} /></Field>
        <Field label="End date" name="endDate" error={e.endDate}><Input type="date" name="endDate" defaultValue={endDate} error={e.endDate} /></Field>
      </div>
      <Field label="Delivery progress (%)" name="progress" error={e.progress}><Input type="number" name="progress" min={0} max={100} defaultValue={progress} error={e.progress} /></Field>
      <SubmitButton variant="secondary" pendingLabel="Saving…">Save plan</SubmitButton>
    </form>
  );
}

export function UpdateForm({ campaignId }: { campaignId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addCampaignUpdate, null);
  const ref = useResetOnSuccess(state);
  const e = state?.errors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="campaignId" value={campaignId} />
      <Field label="Message" name="body" error={e.body}><Textarea name="body" error={e.body} maxLength={4000} placeholder="e.g. Ads are live on Instagram and TikTok. First results next week." /></Field>
      <Field label="Attach a report or file" name="file" error={e.file} optional hint="PDF, CSV, PNG, JPG or WebP, max 10 MB">
        <input id="file" type="file" name="file" accept=".pdf,.csv,image/png,image/jpeg,image/webp" className="block w-full text-sm text-fg-muted file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:text-sm file:text-fg hover:file:bg-white/15" />
      </Field>
      <fieldset className="flex flex-wrap gap-4 text-sm text-fg-muted">
        <legend className="sr-only">Visibility</legend>
        <label className="flex items-center gap-2"><input type="radio" name="visibility" value="artist" defaultChecked className="accent-violet-600" /> Visible to the artist</label>
        <label className="flex items-center gap-2"><input type="radio" name="visibility" value="internal" className="accent-violet-600" /> Internal note (staff only)</label>
      </fieldset>
      <label className="flex items-center gap-2 text-sm text-fg-muted"><input type="checkbox" name="notify" defaultChecked className="accent-violet-600" /> Also email the artist (only for updates visible to the artist)</label>
      <SubmitButton pendingLabel="Saving…">Add to timeline</SubmitButton>
    </form>
  );
}

export function MetricsForm({ campaignId }: { campaignId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addMetrics, null);
  const ref = useResetOnSuccess(state);
  const e = state?.errors ?? {};
  const v = state?.ok ? {} : state?.values ?? {};
  return (
    <form ref={ref} action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Period start" name="periodStart" error={e.periodStart}><Input type="date" name="periodStart" defaultValue={v.periodStart} error={e.periodStart} /></Field>
        <Field label="Period end" name="periodEnd" error={e.periodEnd}><Input type="date" name="periodEnd" defaultValue={v.periodEnd} error={e.periodEnd} /></Field>
        <Field label="Impressions" name="impressions" error={e.impressions} optional><Input inputMode="numeric" name="impressions" defaultValue={v.impressions} error={e.impressions} /></Field>
        <Field label="Clicks" name="clicks" error={e.clicks} optional><Input inputMode="numeric" name="clicks" defaultValue={v.clicks} error={e.clicks} /></Field>
        <Field label="Ad spend (€)" name="adSpend" error={e.adSpend} optional><Input inputMode="decimal" name="adSpend" defaultValue={v.adSpend} error={e.adSpend} /></Field>
        <Field label="Spotify profile visits" name="spotifyProfileVisits" error={e.spotifyProfileVisits} optional><Input inputMode="numeric" name="spotifyProfileVisits" defaultValue={v.spotifyProfileVisits} error={e.spotifyProfileVisits} /></Field>
      </div>
      <Field label="Data source" name="source">
        <Select name="source" defaultValue={v.source ?? "ad_platform"}>
          <option value="ad_platform">Ad platform report (copied from Meta/TikTok/Google Ads)</option>
          <option value="manual">Entered manually by TrackBoost</option>
          <option value="integration">Authorised integration</option>
        </Select>
      </Field>
      <Field label="Source detail" name="sourceDetail" error={e.sourceDetail} hint="Shown to the artist, e.g. “Meta Ads Manager, campaign export 12 Jan”.">
        <Input name="sourceDetail" defaultValue={v.sourceDetail} error={e.sourceDetail} maxLength={200} />
      </Field>
      <p className="text-xs text-fg-subtle">Only enter numbers you can verify. Leave a field empty when the data isn&apos;t available; it will be shown as “Not available”.</p>
      <SubmitButton pendingLabel="Saving…">Save verified metrics</SubmitButton>
    </form>
  );
}
