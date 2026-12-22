"use client";
import clsx from "clsx";
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./button";

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
} | null;

const control =
  "w-full rounded-lg border border-white/10 bg-ink-900 px-3.5 text-sm text-fg placeholder:text-fg-subtle transition-colors hover:border-white/20 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 aria-[invalid=true]:border-danger/60";

export function Field({
  label,
  name,
  error,
  hint,
  children,
  optional,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="flex items-baseline justify-between text-[13px] font-medium text-fg">
        {label}
        {optional && <span className="text-xs font-normal text-fg-subtle">Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, error, ...props }: ComponentProps<"input"> & { error?: string }) {
  // Email fields: no auto-capitalisation or spell check on phones, and the email keyboard.
  const emailProps = props.type === "email" ? { autoCapitalize: "none", spellCheck: false, inputMode: "email" as const } : {};
  return (
    <input
      {...emailProps}
      id={props.name}
      aria-invalid={!!error}
      aria-describedby={error ? `${props.name}-error` : undefined}
      className={clsx(control, "h-10", className)}
      {...props}
    />
  );
}

/** Password field with a show/hide button, and optionally a live checklist of the password rules. */
export function PasswordInput({ error, showRules, className, ...props }: Omit<ComponentProps<"input">, "type"> & { error?: string; showRules?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const rules = [
    { ok: value.length >= 10, label: "10+ characters" },
    { ok: /[a-zA-Z]/.test(value), label: "a letter" },
    { ok: /[0-9]/.test(value), label: "a number" },
  ];
  return (
    <>
      <div className="relative">
        <Input
          {...props}
          type={visible ? "text" : "password"}
          error={error}
          className={clsx("pr-11", className)}
          onChange={(e) => { setValue(e.target.value); props.onChange?.(e); }}
        />
        <button
          type="button"
          onClick={() => setVisible((x) => !x)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-fg-subtle hover:text-fg"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showRules && value.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Password requirements">
          {rules.map((r) => (
            <li key={r.label} className={clsx("flex items-center gap-1", r.ok ? "text-success" : "text-fg-subtle")}>
              <Check className={clsx("h-3 w-3", !r.ok && "opacity-30")} aria-hidden />
              {r.label}<span className="sr-only">{r.ok ? " (done)" : " (missing)"}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Textarea({ className, error, ...props }: ComponentProps<"textarea"> & { error?: string }) {
  return (
    <textarea
      id={props.name}
      aria-invalid={!!error}
      aria-describedby={error ? `${props.name}-error` : undefined}
      className={clsx(control, "min-h-28 py-2.5 leading-6", className)}
      {...props}
    />
  );
}

export function Select({ className, error, ...props }: ComponentProps<"select"> & { error?: string }) {
  return (
    <select
      id={props.name}
      aria-invalid={!!error}
      className={clsx(control, "h-10 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23a6a2b3%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-9", className)}
      {...props}
    />
  );
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
  disabled,
  ...rest
}: ComponentProps<"button"> & { pendingLabel?: string; variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md" | "lg" }) {
  const { pending } = useFormStatus();
  // `disabled` from props must not override the pending state, or a second click could submit twice.
  return (
    <button type="submit" {...rest} disabled={pending || disabled} aria-busy={pending || undefined} className={buttonClass(variant, size, className)}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {pending ? pendingLabel ?? children : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.message) return null;
  const ok = state.ok;
  return (
    <div
      role={ok ? "status" : "alert"}
      className={clsx(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm",
        ok ? "border-success/25 bg-success/10 text-success" : "border-danger/25 bg-danger/10 text-danger",
      )}
    >
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{state.message}</span>
    </div>
  );
}
