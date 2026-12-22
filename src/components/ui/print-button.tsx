"use client";
import { Printer } from "lucide-react";
import { buttonClass } from "./button";

/** Opens the browser's print dialog; "Save as PDF" there gives a clean report (see the print styles). */
export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("ghost")}>
      <Printer className="h-4 w-4" /> {label}
    </button>
  );
}
