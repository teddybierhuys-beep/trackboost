import { Search } from "lucide-react";

export function SearchBar({ q, placeholder, children }: { q?: string; placeholder: string; children?: React.ReactNode }) {
  return (
    <form className="mb-5 flex flex-col gap-3 sm:flex-row" role="search">
      <div className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-ink-900 px-3 focus-within:border-violet-500">
        <Search className="h-4 w-4 text-fg-subtle" aria-hidden />
        <input name="q" defaultValue={q} aria-label={placeholder} placeholder={placeholder} className="h-full w-full bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none" />
      </div>
      {children}
      <button className="h-10 rounded-lg border border-white/10 px-4 text-sm text-fg hover:bg-white/5">Search</button>
    </form>
  );
}
