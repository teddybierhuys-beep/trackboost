import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { COMPANY, companyAddress, companyLine } from "@/lib/company";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms of use for TrackBoost accounts, campaigns, payments, cancellations and refunds.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="23 December 2026">
      <p>{companyLine()} In these terms, &ldquo;TrackBoost&rdquo;, &ldquo;we&rdquo; and &ldquo;us&rdquo; mean {COMPANY.legalName}. &ldquo;You&rdquo; means the person or company that creates an account or orders a campaign.</p>
      <p>These terms apply to every visit to trackboost.nl, every account and every campaign. By creating an account you accept them. If you use TrackBoost for a business (for example a label or management company), you confirm you are allowed to accept these terms on its behalf.</p>

      <h2>1. What TrackBoost does</h2>
      <p>TrackBoost offers music marketing services for independent artists: advertising campaign management, discovery campaigns, honest outreach to playlist curators who publicly invite submissions, artist branding advice and reporting. What is included depends on the package you choose and is listed on the <a href="/pricing">pricing page</a> and in your campaign.</p>
      <p>We deliver effort, expertise and transparent reporting. We do not promise a particular result.</p>

      <h2>2. What we never do</h2>
      <ul>
        <li>We never sell or guarantee streams, listeners, followers or playlist placements.</li>
        <li>We never use bots, fake accounts, click farms or any form of artificial streaming.</li>
        <li>We never pay playlist curators for placements. Curators decide independently whether they add a track.</li>
        <li>We never invent or estimate statistics. Every number in your dashboard shows where it came from.</li>
      </ul>

      <h2>3. Your account</h2>
      <ul>
        <li>You must be at least 16 years old to create an account. If you are under 18, you need permission from a parent or guardian to order a campaign.</li>
        <li>Give correct details and keep your email address up to date, because we send important campaign and payment messages there.</li>
        <li>Keep your password secret. You are responsible for what happens with your account. Tell us right away at {COMPANY.email} if you think someone else has access.</li>
        <li>You can delete your account at any time under Profile. Order records are kept without your personal details, because the law requires us to keep them for bookkeeping.</li>
      </ul>

      <h2>4. Submitting a campaign</h2>
      <p>When you submit a campaign, you choose a package and give us information about your track, audience and goals. Your order is placed when you complete the payment of the service fee. You receive a confirmation by email.</p>
      <p>We review every campaign before it starts, usually within two working days after payment. We may decline a campaign, for example if the music or materials break platform rules, infringe someone&apos;s rights, or don&apos;t fit what we can do well. If we decline, you get the full service fee back.</p>

      <h2>5. Prices, payment and VAT</h2>
      <ul>
        <li>Package prices are a one-off service fee per campaign, in euros, including VAT where VAT applies. If you order as a business with a valid VAT number, VAT may be handled differently on your invoice.</li>
        <li>Payments are processed by our payment provider (Stripe). We never see or store your card details.</li>
        <li>The price you paid is fixed for that campaign, even if package prices change later.</li>
      </ul>

      <h2>6. Advertising spend</h2>
      <p>Advertising spend is the budget paid to platforms such as Meta or TikTok to show ads. It is not part of the service fee, unless a package explicitly says it is included. Before any advertising budget is spent, we agree the amount with you in writing (email is enough). We report the actual spend per platform. Advertising budget you paid in advance but that was not spent is refunded.</p>

      <h2>7. Your right to cancel (withdrawal)</h2>
      <p>If you order as a consumer, you may cancel your order within 14 days after payment without giving a reason. Email {COMPANY.email} or use the contact form and mention your order number.</p>
      <ul>
        <li><strong>Before your campaign has started</strong> (status &ldquo;Submitted&rdquo;, &ldquo;Under review&rdquo; or &ldquo;Approved&rdquo;): you get the full service fee back.</li>
        <li><strong>After your campaign has started</strong> (status &ldquo;In progress&rdquo;): by asking us to start within the 14 days, you agree that we begin the work straight away. If you then cancel, you pay for the part of the work already done and get the rest back. Once the campaign is fully delivered, the right to cancel ends.</li>
      </ul>
      <p>We refund within 14 days after your cancellation, using the same payment method you used.</p>

      <h2>8. Refunds after the cancellation period</h2>
      <ul>
        <li>Campaign declined by us: full refund of the service fee.</li>
        <li>Campaign not started yet: you may cancel and get the full service fee back.</li>
        <li>Campaign started: the service fee is not refunded for work already delivered. If we cannot deliver part of what your package includes, we refund that part.</li>
        <li>Advertising budget that was not spent: always refunded.</li>
        <li>Playlist Pitch (curator outreach) package: we first check whether your track suits the playlists of curators who invite submissions. If it doesn&apos;t, you get the full fee back. If we contact fewer than 20 curators for your track within 28 days of the campaign start, you also get the full fee back. Contacting curators is what we promise; whether a curator replies or adds your song is always their own decision, so a lack of replies or placements is not a reason for a refund.</li>
      </ul>

      <h2>9. Your music and materials</h2>
      <ul>
        <li>You confirm that you own or control the rights to the music, artwork and other materials you submit, and that they don&apos;t break the law, someone else&apos;s rights or the rules of streaming and advertising platforms.</li>
        <li>You keep all rights to your music and materials. You give us permission to use them only to run and report on your campaign, for example in ads and in emails to curators. This permission ends when the campaign ends, except for ads and emails already published or sent.</li>
        <li>We will not use your music or name in our own marketing without asking you first.</li>
      </ul>

      <h2>10. Results and reporting</h2>
      <p>Results depend on your music, audience, budget, platforms and curators, which we don&apos;t control. Your dashboard shows only numbers from advertising platforms, authorised integrations or entered by our team, each labelled with its source. Missing data is shown as &ldquo;Not available&rdquo;, never as an estimate.</p>

      <h2>11. Fair use of TrackBoost</h2>
      <p>Don&apos;t misuse TrackBoost: no attempts to break into accounts or systems, no automated scraping, no false information and no content that is illegal, hateful or infringes someone&apos;s rights. If you do, we may suspend or close your account. Any refund then follows section 8.</p>

      <h2>12. Liability</h2>
      <p>We do our work carefully, but we are only liable for direct damage caused by our own mistakes, and never for more than the service fee you paid for the campaign concerned. We are not liable for indirect damage such as lost income, or for decisions by platforms, curators or listeners. These limits do not apply if we caused damage on purpose or through gross negligence, or where the law does not allow them.</p>

      <h2>13. Availability and changes</h2>
      <p>We try to keep TrackBoost available at all times, but we can&apos;t promise it never goes down, for example during maintenance. We may change these terms. We tell you about important changes by email at least 30 days in advance. Changes never apply to a campaign you already paid for.</p>

      <h2>14. Complaints</h2>
      <p>Not happy? Email {COMPANY.email} with your order or campaign number. We confirm receipt within two working days and give a full answer within 14 days. If we need more time, we tell you why and when you can expect an answer.</p>

      <h2>15. Applicable law</h2>
      <p>Dutch law applies. Disputes go to the competent court in The Hague, unless the law gives you, as a consumer, the right to go to the court where you live. As a consumer you always keep the protection that the law of your own country gives you.</p>

      <h2>16. Contact</h2>
      <p>{COMPANY.legalName}, {companyAddress}. Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. Chamber of Commerce (KvK) {COMPANY.kvk}, VAT {COMPANY.vat}.</p>
    </LegalPage>
  );
}
