"use client";
import { useEffect, useState } from "react";
import { buttonClass } from "./button";

/** Two-step submit button for irreversible actions: first click arms, second click submits. */
export function ConfirmButton({ label, confirmLabel, size = "sm" }: { label: string; confirmLabel: string; size?: "sm" | "md" }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return armed ? (
    <button key="confirm" type="submit" autoFocus className={buttonClass("danger", size)}>{confirmLabel}</button>
  ) : (
    // Separate keys force a new DOM node, so the arming click can never submit the form.
    <button
      key="arm"
      type="button"
      onClick={(e) => {
        e.preventDefault();
        setArmed(true);
      }}
      className={buttonClass("ghost", size)}
    >
      {label}
    </button>
  );
}
