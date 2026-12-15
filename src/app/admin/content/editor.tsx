"use client";
import { Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { saveContent } from "@/actions/admin";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui/form";

type Json = string | Json[] | { [k: string]: Json };

const LABELS: Record<string, string> = {
  heroEyebrow: "Hero eyebrow", heroTitle: "Hero headline", heroSubtitle: "Hero subheading", ctaPrimary: "Main button", ctaSecondary: "Secondary button",
  howTitle: "“How it works” title", howText: "“How it works” text", benefits: "Benefits", finalTitle: "Final call-to-action title", finalText: "Final call-to-action text",
  slug: "Anchor (URL part)", title: "Title", summary: "Short summary", description: "Description", deliverables: "What the customer receives (one per line)",
  question: "Question", answer: "Answer", intro: "Introduction", adSpendNote: "Advertising spend note", disclaimer: "Results disclaimer",
  mission: "Mission", approach: "Approach", values: "Values", text: "Text",
};
const label = (k: string) => LABELS[k] ?? k;
const control = "w-full rounded-lg border border-white/10 bg-ink-900 px-3 text-sm text-fg focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25";

function blank(template: Json): Json {
  if (typeof template === "string") return "";
  if (Array.isArray(template)) return template.length && typeof template[0] === "string" ? [""] : [];
  return Object.fromEntries(Object.entries(template).map(([k, v]) => [k, blank(v)]));
}

function Node({ name, value, onChange }: { name: string; value: Json; onChange: (v: Json) => void }) {
  if (typeof value === "string") {
    const long = value.length > 90 || ["description", "answer", "howText", "approach", "mission", "text"].includes(name);
    return (
      <label className="block space-y-1.5">
        <span className="text-[13px] font-medium text-fg">{label(name)}</span>
        {long ? <textarea className={control + " min-h-24 py-2 leading-6"} value={value} onChange={(e) => onChange(e.target.value)} /> : <input className={control + " h-10"} value={value} onChange={(e) => onChange(e.target.value)} />}
      </label>
    );
  }
  if (Array.isArray(value) && (value.length === 0 || typeof value[0] === "string") && name !== "values" && name !== "benefits" && name !== "faqs" && name !== "services") {
    return (
      <label className="block space-y-1.5">
        <span className="text-[13px] font-medium text-fg">{label(name)}</span>
        <textarea className={control + " min-h-24 py-2 leading-6"} value={(value as string[]).join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} />
      </label>
    );
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-3">
        {name !== "root" && <div className="text-[13px] font-medium text-fg">{label(name)}</div>}
        {value.map((item, i) => (
          <div key={i} className="relative space-y-4 rounded-xl border border-white/[0.08] bg-ink-900/40 p-4 pr-12">
            <span className="absolute left-4 top-[-9px] bg-ink-850 px-1.5 font-mono text-[11px] text-fg-subtle">#{i + 1}</span>
            <button type="button" aria-label="Remove item" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
            <Node name="item" value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />
          </div>
        ))}
        <button type="button" onClick={() => onChange([...value, blank(value[0] ?? "")])} className="flex items-center gap-1.5 text-[13px] text-violet-400 hover:underline"><Plus className="h-3.5 w-3.5" /> Add item</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {Object.entries(value).map(([k, v]) => <Node key={k} name={k} value={v} onChange={(nv) => onChange({ ...value, [k]: nv })} />)}
    </div>
  );
}

export function ContentEditor({ contentKey, initial }: { contentKey: string; initial: Json }) {
  const [value, setValue] = useState<Json>(initial);
  const [state, action] = useActionState<FormState, FormData>(saveContent, null);
  const clean = (v: Json): Json => (typeof v === "string" ? v : Array.isArray(v) ? v.map(clean).filter((x) => x !== "") : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])));
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      <input type="hidden" name="key" value={contentKey} />
      <input type="hidden" name="value" value={JSON.stringify(clean(value))} />
      <Node name="root" value={value} onChange={setValue} />
      <div className="sticky bottom-4 flex justify-end"><SubmitButton pendingLabel="Saving…">Save changes</SubmitButton></div>
    </form>
  );
}
