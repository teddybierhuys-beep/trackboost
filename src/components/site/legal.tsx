import { PageIntro } from "./page-intro";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <PageIntro eyebrow="Legal" title={title} text={`Last updated: ${updated}`} />
      <div className="container-page py-14">
        <article className="prose-tb max-w-3xl">{children}</article>
      </div>
    </>
  );
}
