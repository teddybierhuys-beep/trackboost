"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function MobileNav({ links, appHref }: { links: { href: string; label: string }[]; appHref: string | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="md:hidden">
      <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-white/5 hover:text-fg">
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 border-b border-white/[0.06] bg-ink-950 px-5 pb-6 pt-2">
          <nav aria-label="Mobile" className="flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="border-b border-white/[0.05] py-3 text-[15px] text-fg">{l.label}</Link>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-2">
            {appHref ? (
              <Link href={appHref} className="flex h-11 items-center justify-center rounded-lg bg-violet-600 text-sm font-medium text-white">Open dashboard</Link>
            ) : (
              <>
                <Link href="/register" className="flex h-11 items-center justify-center rounded-lg bg-violet-600 text-sm font-medium text-white">Start your campaign</Link>
                <Link href="/login" className="flex h-11 items-center justify-center rounded-lg border border-white/10 text-sm text-fg">Sign in</Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
