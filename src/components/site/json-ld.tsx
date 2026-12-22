import { COMPANY } from "@/lib/company";
import type { Faq } from "@/lib/content-defaults";

/** Structured data for search engines. `<` is escaped so content can never close the script tag. */
function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function OrganizationJsonLd({ url }: { url: string }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        name: COMPANY.tradeName,
        legalName: COMPANY.legalName,
        url,
        logo: new URL("/icon.svg", url).toString(),
        email: COMPANY.email,
        vatID: COMPANY.vat || undefined,
        address: {
          "@type": "PostalAddress",
          streetAddress: COMPANY.street,
          postalCode: COMPANY.postcode,
          addressLocality: COMPANY.city,
          addressCountry: "NL",
        },
      }}
    />
  );
}

export function FaqJsonLd({ faqs }: { faqs: Faq[] }) {
  if (faqs.length === 0) return null;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
      }}
    />
  );
}
