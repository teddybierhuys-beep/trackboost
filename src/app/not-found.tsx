import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <Logo />
      <p className="mt-12 font-mono text-sm text-violet-400">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-fg">This page doesn&apos;t exist</h1>
      <p className="mt-2 max-w-sm text-sm text-fg-muted">It may have moved, or you may not have access to it.</p>
      <div className="mt-8 flex gap-3"><ButtonLink href="/">Go home</ButtonLink><ButtonLink href="/dashboard" variant="secondary">Dashboard</ButtonLink></div>
    </main>
  );
}
