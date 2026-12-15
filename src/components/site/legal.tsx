import { PageIntro } from "./page-intro";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <PageIntro eyebrow="Legal" title={title} text={`Last updated: ${updated}`} />
      <div className="container-page py-14">
        <div className="mb-10 rounded-xl border border-warning/25 bg-warning/[0.06] p-4 text-[13px] leading-6 text-warning">
          Template text: have this page reviewed by a legal professional and complete the company details (legal name, address, Chamber of Commerce and VAT numbers) before launch.
        </div>
        <article className="prose-tb max-w-3xl">{children}</article>
      </div>
    </>
  );
}
