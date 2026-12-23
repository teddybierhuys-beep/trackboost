"use client";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, ImageUp, Search, X } from "lucide-react";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { saveCampaign } from "@/actions/campaigns";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, SubmitButton, Textarea, type FormState } from "@/components/ui/form";
import { COUNTRIES, GENRES, OUTREACH_MIN_CURATORS } from "@/lib/constants";
import { date as fmtDate, money } from "@/lib/format";
import { campaignSchema, normalizeSpotifyTrackUrl } from "@/lib/validation";

const QUICK_COUNTRIES = ["NL", "BE", "DE", "GB", "US", "FR"] as const;
const MAX_COUNTRIES = 15;
const TEXT_MAX = 1500;

function Counter({ value, max }: { value: string; max: number }) {
  return <span className={clsx("tabular-nums", value.length > max * 0.9 ? "text-warning" : "text-fg-subtle")}>{value.length}/{max}</span>;
}

type Pkg = { id: string; slug: string; name: string; priceCents: number; currency: string; tagline: string; features: string[]; adSpendIncluded: boolean; adSpendNote: string; isHighlighted?: boolean; kind?: string };
export type WizardValues = {
  packageId: string; name: string; artistName: string; spotifyTrackUrl: string; genre: string;
  targetCountries: string[]; audienceDescription: string; goals: string; releaseDate: string;
};

const STEPS = [
  { title: "Package", fields: ["packageId"] },
  { title: "Release", fields: ["name", "artistName", "spotifyTrackUrl", "genre", "releaseDate"] },
  { title: "Audience", fields: ["targetCountries", "audienceDescription"] },
  { title: "Goals & artwork", fields: ["goals"] },
  { title: "Review", fields: [] },
] as const;

export function CampaignWizard({ packages, initial, draftId, hasArtwork, emailVerified }: {
  packages: Pkg[]; initial: WizardValues; draftId?: string; hasArtwork?: boolean; emailVerified: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveCampaign, null);
  const [step, setStep] = useState(0);
  const [v, setV] = useState<WizardValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [artworkPreview, setArtworkPreview] = useState<string | null>(null);
  const [artworkName, setArtworkName] = useState<string | null>(null);
  const [countryQuery, setCountryQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [dirty, setDirty] = useState(false);
  const submitting = useRef(false);

  // Warn before closing the tab or navigating away with unsaved answers.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (submitting.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // New campaigns: keep unsaved answers in this browser tab, so a refresh or a
  // lost connection doesn't wipe them. Drafts are saved on the server instead.
  const STORAGE_KEY = "tb-wizard-new";
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (draftId) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { v: WizardValues; step: number } | null;
      if (saved?.v && packages.some((p) => p.id === saved.v.packageId)) {
        setV(saved.v);
        setStep(Math.min(saved.step, STEPS.length - 1));
        setRestored(true);
      }
    } catch {
      /* storage unavailable or corrupt: start fresh */
    }
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (draftId || !dirty) return;
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v, step })); } catch { /* ignore */ }
  }, [v, step, dirty, draftId]);

  // Free the memory used by the artwork preview.
  useEffect(() => () => { if (artworkPreview) URL.revokeObjectURL(artworkPreview); }, [artworkPreview]);
  const topRef = useRef<HTMLDivElement>(null);

  // Server-side errors: show them and jump to the first step that has one.
  useEffect(() => {
    if (state) submitting.current = false;
    if (state && !state.ok) {
      // The browser clears file inputs after a submit; make that visible.
      setArtworkName(null);
      setArtworkPreview(null);
    }
    if (!state?.errors) return;
    setErrors(state.errors);
    const idx = STEPS.findIndex((s) => s.fields.some((f) => state.errors![f]));
    if (idx >= 0) setStep(idx);
    if (state.errors.artwork) setStep(3);
  }, [state]);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Move keyboard and screen-reader focus to the new step's heading.
    topRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] h2`)?.focus({ preventScroll: true });
  }, [step]);

  const set = <K extends keyof WizardValues>(k: K, val: WizardValues[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    setDirty(true);
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  function validateStep(i: number) {
    const fields = STEPS[i].fields;
    if (!fields.length) return true;
    const mask = Object.fromEntries(fields.map((f) => [f, true])) as Record<(typeof fields)[number], true>;
    const r = campaignSchema.pick(mask).safeParse(v);
    if (r.success) return true;
    const errs: Record<string, string> = {};
    for (const issue of r.error.issues) errs[String(issue.path[0])] ??= issue.message;
    setErrors((e) => ({ ...e, ...errs }));
    return false;
  }

  const next = () => validateStep(step) && setStep((s) => Math.min(s + 1, STEPS.length - 1));
  const pkg = packages.find((p) => p.id === v.packageId);
  const countryList = useMemo(
    () => Object.entries(COUNTRIES).filter(([, n]) => n.toLowerCase().includes(countryQuery.toLowerCase())),
    [countryQuery],
  );

  return (
    <div ref={topRef} className="scroll-mt-24">
      {/* Stepper */}
      <ol className="mb-8 grid grid-cols-5 gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => (i < step || STEPS.slice(0, i).every((_, j) => j < step)) && setStep(i)}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              aria-label={`Step ${i + 1}: ${s.title}${i < step ? " (done)" : ""}`}
              className="group w-full text-left disabled:cursor-default"
            >
              <span className={clsx("block h-1 rounded-full transition-colors", i <= step ? "bg-violet-500" : "bg-white/10")} />
              <span className={clsx("mt-2.5 hidden text-xs sm:block", i === step ? "text-fg" : "text-fg-subtle")}>
                <span className="font-mono">{i + 1}</span> · {s.title}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mb-6 text-sm text-fg-muted sm:hidden">Step {step + 1} of {STEPS.length}: {STEPS[step].title}</p>

      <form
        action={action}
        noValidate
        onSubmit={() => {
          submitting.current = true;
          try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        }}
        onKeyDown={(e) => {
          // Enter in a text field goes to the next step instead of submitting the whole form.
          const t = e.target as HTMLElement;
          if (e.key === "Enter" && t.tagName === "INPUT" && step < STEPS.length - 1) {
            e.preventDefault();
            next();
          }
        }}
      >
        {draftId && <input type="hidden" name="draftId" value={draftId} />}
        <input type="hidden" name="packageId" value={v.packageId} />
        {v.targetCountries.map((c) => <input key={c} type="hidden" name="targetCountries" value={c} />)}

        <div className="card p-6 sm:p-8">
          <FormMessage state={state} />
          {restored && (
            <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-500/25 bg-blue-500/[0.06] px-4 py-3 text-sm text-fg-muted">
              We restored the answers you hadn&apos;t saved yet.
              <button type="button" className="text-[13px] text-fg underline underline-offset-2" onClick={() => { setV(initial); setStep(0); setRestored(false); try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ } }}>Start over</button>
            </div>
          )}

          {/* 1. Package */}
          <div data-step={0} hidden={step !== 0}>
            <h2 tabIndex={-1} className="text-lg font-semibold text-fg focus:outline-none">Choose your package</h2>
            <p className="mt-1 text-sm text-fg-muted">Prices are our service fee. Advertising spend is separate unless included.</p>
            <div role="radiogroup" aria-label="Package" className="mt-6 grid gap-3 md:grid-cols-3">
              {packages.map((p) => {
                const selected = v.packageId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => set("packageId", p.id)}
                    className={clsx(
                      "flex flex-col rounded-xl border p-5 text-left transition-colors",
                      selected ? "border-violet-500 bg-violet-500/[0.07] ring-1 ring-violet-500" : "border-white/10 hover:border-white/20",
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-fg-muted">{p.name}{p.isHighlighted && <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] tracking-wider text-white">Most chosen</span>}</span>
                      <span className={clsx("flex h-5 w-5 items-center justify-center rounded-full border", selected ? "border-violet-500 bg-violet-500 text-white" : "border-white/20")}>
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </span>
                    <span className="mt-3 text-2xl font-semibold text-fg tabular-nums">{money(p.priceCents, p.currency)}</span>
                    <span className="mt-3 space-y-1.5">
                      {p.features.map((f) => <span key={f} className="flex gap-2 text-[13px] text-fg-muted"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />{f}</span>)}
                    </span>
                    <span className="mt-4 rounded-md bg-white/[0.03] px-2.5 py-2 text-[12px] leading-5 text-fg-subtle">
                      {p.kind === "outreach" ? `No ads. Money back if we contact fewer than ${OUTREACH_MIN_CURATORS} curators.` : <>{p.adSpendIncluded ? "Advertising spend included" : "Advertising spend not included"}{p.adSpendNote ? ` — ${p.adSpendNote}` : ""}</>}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.packageId && <p className="mt-3 text-xs text-danger">{errors.packageId}</p>}
          </div>

          {/* 2. Release */}
          <div data-step={1} hidden={step !== 1} className="space-y-5">
            <div>
              <h2 tabIndex={-1} className="text-lg font-semibold text-fg focus:outline-none">About the release</h2>
              <p className="mt-1 text-sm text-fg-muted">Which track should we promote?</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Campaign name" name="name" error={errors.name} hint="Usually the track title.">
                <Input name="name" value={v.name} onChange={(e) => set("name", e.target.value)} error={errors.name} maxLength={100} />
              </Field>
              <Field label="Artist name" name="artistName" error={errors.artistName}>
                <Input name="artistName" value={v.artistName} onChange={(e) => set("artistName", e.target.value)} error={errors.artistName} maxLength={80} />
              </Field>
            </div>
            <Field label="Spotify track URL" name="spotifyTrackUrl" error={errors.spotifyTrackUrl} hint="In Spotify: ··· → Share → Copy Song Link. Links with “?si=…” are cleaned up automatically.">
              <Input name="spotifyTrackUrl" inputMode="url" placeholder="https://open.spotify.com/track/…" value={v.spotifyTrackUrl} onChange={(e) => set("spotifyTrackUrl", e.target.value.trim())} onBlur={(e) => set("spotifyTrackUrl", normalizeSpotifyTrackUrl(e.target.value))} error={errors.spotifyTrackUrl} autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="Genre" name="genre" error={errors.genre}>
              <Select name="genre" value={v.genre} onChange={(e) => set("genre", e.target.value)} error={errors.genre}>
                <option value="">Choose a genre</option>
                {GENRES.map((g) => <option key={g}>{g}</option>)}
              </Select>
            </Field>
            <Field label="Release date" name="releaseDate" optional error={errors.releaseDate} hint="Not out yet? Add the date and you get a release plan with concrete dates. Already out? You can leave it empty.">
              <Input type="date" name="releaseDate" value={v.releaseDate} onChange={(e) => set("releaseDate", e.target.value)} error={errors.releaseDate} className="sm:max-w-[220px]" />
            </Field>
          </div>

          {/* 3. Audience */}
          <div data-step={2} hidden={step !== 2} className="space-y-6">
            <div>
              <h2 tabIndex={-1} className="text-lg font-semibold text-fg focus:outline-none">Who should hear it?</h2>
              <p className="mt-1 text-sm text-fg-muted">Choose up to 15 target countries and describe your ideal listener.</p>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-fg">
                Target countries
                <span className={clsx("text-xs font-normal tabular-nums", v.targetCountries.length > MAX_COUNTRIES ? "text-danger" : "text-fg-subtle")}>{v.targetCountries.length} of max. {MAX_COUNTRIES} selected</span>
              </div>
              <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-fg-subtle">Quick add:</span>
                {QUICK_COUNTRIES.filter((c) => !v.targetCountries.includes(c)).map((c) => (
                  <button key={c} type="button" onClick={() => set("targetCountries", [...v.targetCountries, c])} className="rounded-full border border-white/10 px-2.5 py-0.5 text-fg-muted hover:border-white/25 hover:text-fg">
                    + {COUNTRIES[c]}
                  </button>
                ))}
                {v.targetCountries.length > 0 && <button type="button" onClick={() => set("targetCountries", [])} className="ml-1 text-fg-subtle underline-offset-2 hover:text-fg hover:underline">Clear all</button>}
              </div>
              {v.targetCountries.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {v.targetCountries.map((c) => (
                    <button key={c} type="button" onClick={() => set("targetCountries", v.targetCountries.filter((x) => x !== c))} className="flex items-center gap-1.5 rounded-full bg-violet-500/15 py-1 pl-3 pr-2 text-xs text-violet-400 ring-1 ring-inset ring-violet-500/25 hover:bg-violet-500/25">
                      {COUNTRIES[c]} <X className="h-3 w-3" aria-hidden /><span className="sr-only">(remove)</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="rounded-lg border border-white/10 bg-ink-900">
                <div className="flex items-center gap-2 border-b border-white/[0.06] px-3">
                  <Search className="h-4 w-4 text-fg-subtle" />
                  <input type="search" aria-label="Search countries" placeholder="Search countries" value={countryQuery} onChange={(e) => setCountryQuery(e.target.value)} className="h-10 w-full bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none" />
                </div>
                <div className="grid max-h-56 grid-cols-1 overflow-y-auto p-1.5 sm:grid-cols-2 md:grid-cols-3">
                  {countryList.length === 0 && <p className="col-span-full px-2.5 py-2 text-sm text-fg-subtle">No country matches “{countryQuery}”.</p>}
                  {countryList.map(([code, name]) => {
                    const checked = v.targetCountries.includes(code);
                    return (
                      <label key={code} className={clsx("flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm hover:bg-white/[0.04] hover:text-fg", checked ? "bg-violet-500/[0.08] text-fg" : "text-fg-muted")}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-violet-600"
                          checked={checked}
                          onChange={() => set("targetCountries", checked ? v.targetCountries.filter((x) => x !== code) : [...v.targetCountries, code])}
                        />
                        {name}
                      </label>
                    );
                  })}
                </div>
              </div>
              {errors.targetCountries && <p className="mt-1.5 text-xs text-danger">{errors.targetCountries}</p>}
            </div>
            <Field label="Ideal audience" name="audienceDescription" error={errors.audienceDescription} hint={<span className="flex justify-between gap-3"><span>Age, interests, similar artists, where they listen. The more specific, the better.</span><Counter value={v.audienceDescription} max={TEXT_MAX} /></span>}>
              <Textarea name="audienceDescription" value={v.audienceDescription} onChange={(e) => set("audienceDescription", e.target.value)} error={errors.audienceDescription} maxLength={TEXT_MAX} placeholder="e.g. 18–30 year olds who listen to Tame Impala and Glass Animals, interested in festivals and vinyl…" />
            </Field>
          </div>

          {/* 4. Goals & artwork */}
          <div data-step={3} hidden={step !== 3} className="space-y-6">
            <div>
              <h2 tabIndex={-1} className="text-lg font-semibold text-fg focus:outline-none">Goals and artwork</h2>
              <p className="mt-1 text-sm text-fg-muted">What would make this campaign a success for you?</p>
            </div>
            <Field label="Campaign goals" name="goals" error={errors.goals} hint={<span className="flex justify-between gap-3"><span>One or two concrete goals help us plan the right mix.</span><Counter value={v.goals} max={TEXT_MAX} /></span>}>
              <Textarea name="goals" value={v.goals} onChange={(e) => set("goals", e.target.value)} error={errors.goals} maxLength={TEXT_MAX} placeholder="e.g. Grow followers in Germany ahead of my EP, test which audience responds best, build a pre-save list…" />
            </Field>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-fg">Promotional artwork <span className="text-xs font-normal text-fg-subtle">Optional · PNG, JPG or WebP · max 5 MB</span></div>
              <label className={clsx("flex cursor-pointer items-center gap-4 rounded-xl border border-dashed p-4 transition-colors hover:border-white/25", errors.artwork ? "border-danger/50" : "border-white/15")}>
                {artworkPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={artworkPreview} alt="" className="h-16 w-16 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/[0.04] text-fg-subtle"><ImageUp className="h-6 w-6" /></span>
                )}
                <span className="text-sm">
                  <span className="block text-fg">{artworkName ?? (hasArtwork ? "Artwork uploaded — choose a file to replace it" : "Choose an image")}</span>
                  <span className="text-fg-subtle">Square cover art (at least 1000×1000) works best.</span>
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  name="artwork"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    setErrors((er) => ({ ...er, artwork: "" }));
                    if (!f) return;
                    if (f.size > 5 * 1024 * 1024) {
                      setErrors((er) => ({ ...er, artwork: "The file is too large (max 5 MB)." }));
                      e.target.value = "";
                      return;
                    }
                    setArtworkName(f.name);
                    setArtworkPreview(URL.createObjectURL(f));
                  }}
                />
              </label>
              {errors.artwork && <p className="mt-1.5 text-xs text-danger">{errors.artwork}</p>}
            </div>
          </div>

          {/* 5. Review */}
          <div data-step={4} hidden={step !== 4}>
            <h2 tabIndex={-1} className="text-lg font-semibold text-fg focus:outline-none">Review your campaign</h2>
            <p className="mt-1 text-sm text-fg-muted">Check everything before you submit. You can go back to change any step.</p>
            <dl className="mt-6 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07]">
              {[
                ["Package", pkg ? `${pkg.name} — ${money(pkg.priceCents, pkg.currency)}` : "—", 0],
                ["Campaign name", v.name, 1],
                ["Artist", v.artistName, 1],
                ["Spotify track", v.spotifyTrackUrl, 1],
                ["Genre", v.genre, 1],
                ["Release date", v.releaseDate ? fmtDate(v.releaseDate) : "", 1],
                ["Target countries", v.targetCountries.map((c) => COUNTRIES[c]).sort().join(", "), 2],
                ["Ideal audience", v.audienceDescription, 2],
                ["Goals", v.goals, 3],
                ["Artwork", artworkName ?? (hasArtwork ? "Uploaded" : "None"), 3],
              ].map(([label, value, s]) => (
                <div key={label as string} className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr_auto] sm:gap-4">
                  <dt className="text-[13px] text-fg-subtle">{label}</dt>
                  <dd className="whitespace-pre-line break-words text-sm text-fg">{value || "—"}</dd>
                  <button type="button" onClick={() => setStep(s as number)} className="justify-self-start text-xs text-violet-400 hover:underline sm:justify-self-end">Edit</button>
                </div>
              ))}
            </dl>
            {pkg && (
              <div className="mt-5 flex items-baseline justify-between rounded-lg border border-white/[0.07] px-4 py-3">
                <span className="text-sm text-fg-muted">To pay after submitting <span className="text-fg-subtle">(one-off service fee)</span></span>
                <span className="text-lg font-semibold tabular-nums text-fg">{money(pkg.priceCents, pkg.currency)}</span>
              </div>
            )}
            <div className="mt-5 rounded-lg bg-white/[0.03] p-4 text-[13px] leading-6 text-fg-muted">
              By submitting you confirm you own or control the rights to this music. We review every campaign before it starts. We never guarantee streams or playlist placements. If we reject your campaign, your service fee is refunded in full.
              {pkg && pkg.kind === "outreach" && <> We first check whether your track suits curators&apos; playlists; if it doesn&apos;t, you get a full refund. We contact at least {OUTREACH_MIN_CURATORS} curators who publicly invite submissions, or refund your fee. Curators decide themselves.</>}
              {pkg && pkg.kind !== "outreach" && !pkg.adSpendIncluded && <> Advertising spend is not included in this package and will be agreed with you separately.</>}
            </div>
            {!emailVerified && (
              <p className="mt-4 rounded-lg border border-warning/25 bg-warning/10 p-3 text-[13px] text-warning">Confirm your email address to submit. You can save this campaign as a draft now.</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            {step > 0 && <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" /> Back</Button>}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {step > 0 && <SubmitButton name="intent" value="draft" variant="secondary" pendingLabel="Saving…">Save as draft</SubmitButton>}
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></Button>
            ) : (
              <SubmitButton name="intent" value="submit" disabled={!emailVerified} pendingLabel="Submitting…">
                Submit & continue to payment
              </SubmitButton>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
