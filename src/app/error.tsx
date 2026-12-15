"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      <h1 className="text-2xl font-semibold text-fg">Something went wrong</h1>
      <p className="mt-2 max-w-md break-words text-sm text-fg-muted">{error.message && !error.digest ? error.message : "An unexpected error occurred. Please try again."}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>}
      <Button className="mt-8" onClick={reset}>Try again</Button>
    </main>
  );
}
