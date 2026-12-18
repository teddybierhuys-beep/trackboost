import { COUNTRIES, GENRES } from "@/lib/constants";

/** Uncontrolled checkbox grid, used for genres and countries. */
export function CheckboxGrid({ name, label, hint, options, selected, error }: { name: string; label: string; hint?: string; options: [string, string][]; selected: string[]; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium text-fg">{label}</legend>
      {hint && <p className="mb-2 text-xs text-fg-subtle">{hint}</p>}
      <div className="grid max-h-48 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto rounded-lg border border-white/[0.08] bg-ink-900/40 p-3 sm:grid-cols-3">
        {options.map(([value, text]) => (
          <label key={value} className="flex items-center gap-2 py-0.5 text-[13px] text-fg-muted">
            <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)} className="h-4 w-4 accent-violet-600" /> {text}
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
    </fieldset>
  );
}

export const GENRE_OPTIONS: [string, string][] = GENRES.map((g) => [g, g]);
export const COUNTRY_OPTIONS: [string, string][] = Object.entries(COUNTRIES).sort((a, b) => a[1].localeCompare(b[1]));
