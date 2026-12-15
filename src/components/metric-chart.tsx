"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartPoint = { label: string; value: number | null; detail?: string };

const AXIS = { stroke: "#8a8596", fontSize: 11, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, format }: { active?: boolean; payload?: { payload: ChartPoint }[]; format: (n: number) => string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-xs shadow-xl">
      <div className="text-fg-subtle">{p.label}</div>
      <div className="mt-0.5 font-medium tabular-nums text-fg">{p.value === null ? "No data" : format(p.value)}</div>
      {p.detail && <div className="mt-0.5 text-fg-subtle">{p.detail}</div>}
    </div>
  );
}

/**
 * One metric per chart (single series, single axis). Periods without data are
 * left empty rather than drawn as zero.
 */
export function MetricChart({ data, kind = "bar", format = "number", title }: { data: ChartPoint[]; kind?: "bar" | "line"; format?: "number" | "money" | "percent"; title: string }) {
  const fmt = (n: number) =>
    format === "money"
      ? new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(n / 100)
      : format === "percent"
        ? `${(n * 100).toFixed(2)}%`
        : new Intl.NumberFormat("en-IE", { notation: n >= 10000 ? "compact" : "standard" }).format(n);
  // Axis ticks: short labels (no cents) so they never clip.
  const tick = (n: number) =>
    format === "money"
      ? new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0, notation: n >= 1000000 ? "compact" : "standard" }).format(n / 100)
      : format === "percent"
        ? `${(n * 100).toFixed(1)}%`
        : fmt(n);
  return (
    <figure aria-label={title} className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" />
            <YAxis {...AXIS} width={56} tickFormatter={tick} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<TooltipBox format={fmt} />} />
            <Bar dataKey="value" fill="#8b6cff" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" />
            <YAxis {...AXIS} width={56} tickFormatter={tick} />
            <Tooltip cursor={{ stroke: "rgba(255,255,255,0.2)" }} content={<TooltipBox format={fmt} />} />
            <Line dataKey="value" stroke="#5aa8ff" strokeWidth={2} dot={{ r: 4, fill: "#5aa8ff", stroke: "#111017", strokeWidth: 2 }} connectNulls={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </figure>
  );
}
