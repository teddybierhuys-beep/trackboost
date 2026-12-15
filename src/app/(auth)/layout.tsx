import { CookieNotice } from "@/components/site/cookie-notice";
import Link from "next/link";
import { EnvironmentBanner } from "@/components/site/demo-banner";
import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <EnvironmentBanner />
      <div className="relative flex flex-1 flex-col">
        <div className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <header className="container-page flex h-16 items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm text-fg-muted hover:text-fg">Back to site</Link>
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-5 pb-16 pt-8 sm:pt-16">
          <div className="w-full max-w-[420px] animate-fade-up">{children}</div>
        </main>
      </div>
      <CookieNotice />
    </div>
  );
}
