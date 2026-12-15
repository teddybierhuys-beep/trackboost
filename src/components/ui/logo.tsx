import Link from "next/link";

/** TrackBoost mark: three rising bars forming a forward "play" shape. */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tb-g" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7552f5" />
          <stop offset="1" stopColor="#5aa8ff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#16141d" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="rgba(255,255,255,0.08)" />
      <rect x="8" y="14" width="3.6" height="8" rx="1.8" fill="url(#tb-g)" opacity="0.55" />
      <rect x="14.2" y="11" width="3.6" height="14" rx="1.8" fill="url(#tb-g)" opacity="0.8" />
      <path d="M20.4 8.6c0-1.2 1.3-1.9 2.3-1.3l3.9 2.5c.9.6.9 1.9 0 2.5l-3.9 2.5c-1 .6-2.3-.1-2.3-1.3V8.6Z" fill="url(#tb-g)" />
      <rect x="20.4" y="15.5" width="3.6" height="9.5" rx="1.8" fill="url(#tb-g)" />
    </svg>
  );
}

export function Logo({ href = "/", suffix }: { href?: string; suffix?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-semibold tracking-tight text-fg">
      <LogoMark />
      <span className="text-[17px]">TrackBoost</span>
      {suffix && (
        <span className="rounded-md border border-white/10 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-fg-muted">
          {suffix}
        </span>
      )}
    </Link>
  );
}
