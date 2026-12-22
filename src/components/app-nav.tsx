"use client";
import clsx from "clsx";
import {
  ArrowLeftRight, Inbox, LayoutDashboard,
  ListMusic, LogOut, Mail, Megaphone, Menu, Package, PenSquare, Receipt, ShieldCheck, UserRound, Users, X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/actions/auth";

const ICONS = { ArrowLeftRight, Inbox, LayoutDashboard, ListMusic, Mail, Megaphone, Package, PenSquare, Receipt, ShieldCheck, UserRound, Users } satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean; group?: string; count?: number };

function Items({ items }: { items: NavItem[] }) {
  const path = usePathname();
  let lastGroup: string | undefined;
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.exact ? path === item.href : path === item.href || path.startsWith(item.href + "/");
        const header = item.group && item.group !== lastGroup ? item.group : null;
        lastGroup = item.group;
        return (
          <li key={item.href}>
            {header && <div className="px-3 pb-2 pt-5 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-subtle">{header}</div>}
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active ? "bg-white/[0.06] text-fg" : "text-fg-muted hover:bg-white/[0.03] hover:text-fg",
              )}
            >
              <Icon className={clsx("h-4 w-4", active ? "text-violet-400" : "")} aria-hidden />
              {item.label}
              {!!item.count && (
                <span className="ml-auto rounded-full bg-violet-500/20 px-1.5 text-[11px] font-medium tabular-nums text-violet-300">
                  {item.count}<span className="sr-only">{item.href.endsWith("/messages") ? " unread" : " waiting for review"}</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AppNav({ items }: { items: NavItem[] }) {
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
    <>
      <nav aria-label="App" className="hidden lg:block"><Items items={items} /></nav>
      <button className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-white/5 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 border-b border-white/[0.06] bg-ink-900 px-3 pb-4 lg:hidden">
          <Items items={items} />
          <form action={logout} className="mt-2 border-t border-white/[0.06] pt-2">
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-muted hover:text-fg"><LogOut className="h-4 w-4" />Sign out</button>
          </form>
        </div>
      )}
    </>
  );
}
