"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      <h1 className="text-2xl font-semibold text-fg">Something went wrong</h1>
      <p className="mt-2 max-w-md break-words text-sm text-fg-muted">{error.message && !error.digest ? error.message : "An unexpected error occurred. Please try again."}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className="inline-flex h-10 items-center px-4 text-sm text-fg-muted hover:text-fg">Go home</Link>
      </div>
      <p className="mt-6 max-w-md text-xs text-fg-subtle">
        Still not working? Email <a href="mailto:info@trackboost.nl" className="underline underline-offset-2">info@trackboost.nl</a>
        {error.digest ? " and mention the reference above." : "."}
      </p>
    </main>
  );
}
