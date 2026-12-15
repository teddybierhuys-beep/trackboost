import clsx from "clsx";
import { STATUS_LABEL } from "@/lib/constants";
import type { ReactNode } from "react";

type Tone = "neutral" | "violet" | "blue" | "success" | "warning" | "danger";
const tones: Record<Tone, string> = {
  neutral: "bg-white/[0.06] text-fg-muted ring-white/10",
  violet: "bg-violet-500/10 text-violet-400 ring-violet-500/25",
  blue: "bg-blue-500/10 text-blue-400 ring-blue-500/25",
  success: "bg-success/10 text-success ring-success/25",
  warning: "bg-warning/10 text-warning ring-warning/25",
  danger: "bg-danger/10 text-danger ring-danger/25",
};

export function Badge({ tone = "neutral", children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", tones[tone])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<keyof typeof STATUS_LABEL, Tone> = {
  draft: "neutral",
  submitted: "blue",
  under_review: "warning",
  approved: "violet",
  in_progress: "violet",
  completed: "success",
  rejected: "danger",
};

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABEL }) {
  return (
    <Badge tone={STATUS_TONE[status]} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

const ORDER_TONE: Record<string, Tone> = {
  pending: "warning",
  paid: "success",
  failed: "danger",
  cancelled: "neutral",
  refunded: "blue",
  partially_refunded: "blue",
};
export function OrderBadge({ status }: { status: string }) {
  return <Badge tone={ORDER_TONE[status] ?? "neutral"}>{status.replace("_", " ").replace(/^./, (c) => c.toUpperCase())}</Badge>;
}
