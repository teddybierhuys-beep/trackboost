export function PageIntro({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      <div className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
      <div className="container-page py-16 sm:py-20">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight text-fg sm:text-[44px]">{title}</h1>
        {text && <p className="mt-5 max-w-2xl text-base leading-7 text-fg-muted">{text}</p>}
      </div>
    </section>
  );
}
