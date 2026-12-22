import { Globe, LifeBuoy, LogOut } from "lucide-react";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { EnvironmentBanner } from "@/components/site/demo-banner";
import { Logo } from "@/components/ui/logo";
import { AppNav, type NavItem } from "./app-nav";

export function AppShell({
  nav,
  user,
  badge,
  children,
}: {
  nav: NavItem[];
  user: { email: string; name: string | null; roleLabel: string };
  badge?: string;
  children: React.ReactNode;
}) {
  const isAdminArea = !!badge;
  const initials = (user.name ?? user.email).trim().slice(0, 2).toUpperCase();
  return (
    <div className="min-h-dvh">
      <EnvironmentBanner />
      <div className="lg:grid lg:grid-cols-[248px_1fr]">
        <aside className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-900/95 backdrop-blur lg:h-dvh lg:border-b-0 lg:border-r">
          <div className="flex h-16 items-center justify-between px-5 lg:h-auto lg:flex-col lg:items-stretch lg:gap-8 lg:py-6">
            <Logo href={nav[0].href} suffix={badge} />
            <AppNav items={nav} />
          </div>
          <div className="absolute inset-x-0 bottom-0 hidden border-t border-white/[0.06] p-4 lg:block">
            {isAdminArea ? (
              <Link href="/" className="mb-3 flex items-center gap-2.5 rounded-lg px-1 text-[13px] text-fg-subtle hover:text-fg"><Globe className="h-4 w-4" aria-hidden /> View website</Link>
            ) : (
              <Link href="/contact" className="mb-3 flex items-center gap-2.5 rounded-lg px-1 text-[13px] text-fg-subtle hover:text-fg"><LifeBuoy className="h-4 w-4" aria-hidden /> Help &amp; contact</Link>
            )}
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-400 ring-1 ring-violet-500/25">{initials}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-fg">{user.name ?? user.email}</div>
                <div className="truncate text-xs text-fg-subtle">{user.roleLabel}</div>
              </div>
              <form action={logout}>
                <button aria-label="Sign out" title="Sign out" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-white/5 hover:text-fg"><LogOut className="h-4 w-4" /></button>
              </form>
            </div>
          </div>
        </aside>
        <main id="main" className="min-w-0 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-6xl animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
}
