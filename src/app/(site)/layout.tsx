import { CookieNotice } from "@/components/site/cookie-notice";
import { EnvironmentBanner } from "@/components/site/demo-banner";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EnvironmentBanner />
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <CookieNotice />
    </>
  );
}
