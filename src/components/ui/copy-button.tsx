"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Small button that copies a value (e.g. a campaign ID) to the clipboard. */
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* Clipboard not available (e.g. old browser): nothing to do. */
        }
      }}
      className="inline-flex h-6 w-6 items-center justify-center rounded text-fg-subtle hover:bg-white/5 hover:text-fg"
      aria-label={copied ? "Copied" : `${label} ${value}`}
      title={copied ? "Copied" : label}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      <span className="sr-only" aria-live="polite">{copied ? "Copied to clipboard" : ""}</span>
    </button>
  );
}
