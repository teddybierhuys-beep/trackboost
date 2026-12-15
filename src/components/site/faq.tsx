import { Plus } from "lucide-react";
import type { Faq } from "@/lib/content-defaults";

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
      {faqs.map((f) => (
        <details key={f.question} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-[15px] font-medium text-fg">
            {f.question}
            <Plus className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle transition-transform duration-200 group-open:rotate-45" aria-hidden />
          </summary>
          <p className="mt-3 max-w-3xl pr-10 text-sm leading-7 text-fg-muted">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
