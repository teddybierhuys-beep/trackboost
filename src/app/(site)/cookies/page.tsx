import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Cookie policy",
  description: "TrackBoost only uses cookies that are strictly necessary to sign in and keep the site secure. No tracking or advertising cookies.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <LegalPage title="Cookie policy" updated="15 December 2026">
      <p>TrackBoost uses only strictly necessary cookies. These do not require consent under the GDPR and ePrivacy rules.</p>
      <h2>Cookies we use</h2>
      <ul>
        <li><strong>tb_session</strong> — keeps you signed in. HTTP-only, expires after 30 days or when you sign out.</li>
      </ul>
      <p>We also store a small flag in your browser&rsquo;s local storage so the cookie notice isn&rsquo;t shown again.</p>
      <h2>No tracking</h2>
      <p>We do not use analytics, advertising or social media tracking cookies. If we ever add them, we will ask for your consent first.</p>
      <p>When you pay with Stripe, Stripe may set its own cookies on its checkout page for fraud prevention.</p>
    </LegalPage>
  );
}
