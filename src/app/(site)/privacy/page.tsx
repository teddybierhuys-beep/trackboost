import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { companyLine } from "@/lib/company";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How TrackBoost collects, uses and protects your personal data, and how to exercise your rights under the GDPR.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="15 December 2026">
      <p>TrackBoost (&ldquo;we&rdquo;) respects your privacy. This policy explains which personal data we process, why, and what rights you have under the General Data Protection Regulation (GDPR).</p>
      <h2>Who is responsible</h2>
      <p>{companyLine()} It is the data controller for the personal data described here.</p>
      <h2>Which data we process</h2>
      <ul>
        <li><strong>Account data:</strong> email address, password (stored only as a secure hash), role and sign-in times.</li>
        <li><strong>Artist profile:</strong> artist name, country, genre, Spotify, Instagram and TikTok links and profile description.</li>
        <li><strong>Campaign data:</strong> track links, target countries, audience and goal descriptions, uploaded artwork, and campaign results.</li>
        <li><strong>Order and payment data:</strong> package, amount and payment status. Card details are handled by our payment provider (Stripe) and never reach our servers.</li>
        <li><strong>Contact messages:</strong> name, email and the content of your message.</li>
        <li><strong>Technical data:</strong> a session cookie and, for security, your IP address in rate-limiting records.</li>
      </ul>
      <h2>Why we process it (legal bases)</h2>
      <ul>
        <li>To provide our services and run your campaigns (performance of a contract).</li>
        <li>To process payments and keep accounting records (legal obligation).</li>
        <li>To secure the platform and prevent abuse (legitimate interest).</li>
        <li>To answer your questions (legitimate interest).</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>Only with processors that help us deliver the service, under a data processing agreement: hosting and database provider, payment provider (Stripe), and email provider. When we run advertising for you, campaign creatives and targeting settings are shared with the advertising platforms concerned. We never sell personal data.</p>
      <h2>How long we keep it</h2>
      <p>Account and campaign data are kept while your account is active. Order records are kept for 7 years to meet tax obligations. Contact messages are deleted after 12 months.</p>
      <h2>Your rights</h2>
      <p>You may access, correct, export or delete your data, object to processing or restrict it. You can download your data and delete your account yourself under <em>Dashboard → Profile</em>. You also have the right to lodge a complaint with your data protection authority (in the Netherlands: the Autoriteit Persoonsgegevens).</p>
      <h2>Security</h2>
      <p>Passwords are hashed with bcrypt, connections are encrypted, access is role-based, and artists can only see their own data.</p>
    </LegalPage>
  );
}
