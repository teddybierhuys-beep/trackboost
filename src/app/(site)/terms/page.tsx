import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { companyLine } from "@/lib/company";

export const metadata: Metadata = {
  title: "Terms & conditions",
  description: "The terms that apply to TrackBoost accounts, campaigns, payments and refunds.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms & conditions" updated="15 December 2026">
      <p>{companyLine()} These terms apply to every TrackBoost account, campaign and order.</p>
      <h2>1. Our service</h2>
      <p>TrackBoost provides music marketing services: advertising campaign management, discovery campaigns, playlist outreach, artist branding advice and reporting. We deliver effort and expertise, not a guaranteed outcome.</p>
      <h2>2. No guarantees of streams or placements</h2>
      <p>We do not sell streams and do not guarantee any number of streams, listeners, followers or playlist placements. Playlist curators decide independently, and we never pay curators for placements. We never use bots, fake accounts or artificial streaming.</p>
      <h2>3. Prices and advertising spend</h2>
      <p>Package prices are a service fee. Advertising spend paid to platforms is separate unless a package explicitly includes it, and is agreed with you in writing before it is spent.</p>
      <h2>4. Review and refunds</h2>
      <p>Every campaign is reviewed before it starts. If we reject a campaign, we refund the service fee in full. Once a campaign has started, the service fee is not refundable for work already delivered.</p>
      <h2>5. Your responsibilities</h2>
      <p>You confirm you own or control the rights to the music and materials you submit, and that they do not infringe third-party rights or platform rules.</p>
      <h2>6. Reporting</h2>
      <p>Reports contain data from advertising platforms, authorised integrations or entered by our team, each labelled by source. We do not estimate or fabricate statistics.</p>
      <h2>7. Liability</h2>
      <p>Our liability is limited to the service fee paid for the campaign concerned, except in case of intent or gross negligence.</p>
      <h2>8. Applicable law</h2>
      <p>Dutch law applies. [To be confirmed by legal counsel.]</p>
    </LegalPage>
  );
}
