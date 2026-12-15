"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * TrackBoost only sets strictly necessary cookies (the sign-in session), which
 * don't require consent under the GDPR/ePrivacy rules. This notice informs
 * visitors. If analytics or marketing cookies are ever added, replace it with
 * a real opt-in consent banner BEFORE loading those scripts.
 */
export function CookieNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    setShow(localStorage.getItem("tb_cookie_notice") !== "1");
  }, []);
  if (!show) return null;
  return (
    <div role="region" aria-label="Cookie notice" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl animate-fade-up rounded-xl border border-white/10 bg-ink-800/95 p-4 shadow-2xl backdrop-blur sm:inset-x-auto sm:right-5 sm:bottom-5">
      <p className="text-[13px] leading-6 text-fg-muted">
        We only use essential cookies to keep you signed in. No tracking or advertising cookies.{" "}
        <Link href="/cookies" className="text-fg underline underline-offset-2">Cookie policy</Link>
      </p>
      <div className="mt-3 flex justify-end">
        <button
          onClick={() => {
            localStorage.setItem("tb_cookie_notice", "1");
            setShow(false);
          }}
          className="h-8 rounded-lg bg-white/10 px-3 text-[13px] font-medium text-fg hover:bg-white/15"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
