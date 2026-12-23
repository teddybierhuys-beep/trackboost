import { getCurrentUser } from "@/lib/auth/session";
import { isStaff } from "@/lib/auth/guards";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";

export const SITE_NAV = [
  { href: "/services", label: "Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/guide", label: "Release guide" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const appHref = user ? (isStaff(user) ? "/admin" : "/dashboard") : null;
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {SITE_NAV.map((l) => (
            <NavLink key={l.href} href={l.href}>{l.label}</NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {appHref ? (
            <ButtonLink href={appHref} size="sm">{isStaff(user) ? "Admin" : "Dashboard"}</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">Sign in</ButtonLink>
              <ButtonLink href="/register" size="sm">Start your campaign</ButtonLink>
            </>
          )}
        </div>
        <MobileNav links={SITE_NAV} appHref={appHref} />
      </div>
    </header>
  );
}
