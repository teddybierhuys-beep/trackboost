"use client";
import { Send, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sendNextPitchAction } from "@/actions/curators";
import { Button } from "@/components/ui/button";

type Log = { tone: "ok" | "bad" | "info"; text: string };

/**
 * "Send all" button. Sends one email at a time by calling the server, which
 * enforces the daily limit and the pause between emails. The page has to stay
 * open while it runs; closing it simply stops after the current email.
 */
export function PitchSender({ campaignId, queued, sentToday, daily, intervalSeconds, disabled }: { campaignId: string; queued: number; sentToday: number; daily: number; intervalSeconds: number; disabled?: boolean }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [log, setLog] = useState<Log[]>([]);
  const [today, setToday] = useState(sentToday);
  const stop = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);

  const add = (l: Log) => setLog((prev) => [l, ...prev].slice(0, 50));
  const finish = (l?: Log) => { if (l) add(l); setRunning(false); setCountdown(0); router.refresh(); };

  const wait = (seconds: number) =>
    new Promise<void>((resolve) => {
      let left = seconds;
      setCountdown(left);
      const tick = () => {
        if (stop.current || left <= 0) { setCountdown(0); resolve(); return; }
        left -= 1;
        setCountdown(left);
        timer.current = setTimeout(tick, 1000);
      };
      timer.current = setTimeout(tick, 1000);
    });

  async function run() {
    setArmed(false);
    setRunning(true);
    stop.current = false;
    add({ tone: "info", text: "Started. Keep this page open." });
    for (;;) {
      if (stop.current) return finish({ tone: "info", text: "Stopped. Nothing more will be sent." });
      const r = await sendNextPitchAction(campaignId);
      if (r.state === "error") return finish({ tone: "bad", text: r.message });
      if (r.state === "done") { setToday(r.sentToday); return finish({ tone: "ok", text: "Done: all selected emails have been sent." }); }
      if (r.state === "limit") { setToday(r.sentToday); return finish({ tone: "bad", text: `Daily limit of ${daily} reached. ${r.remaining} email${r.remaining === 1 ? "" : "s"} left for tomorrow.` }); }
      setToday(r.sentToday);
      if (r.state === "sent") { add({ tone: "ok", text: `Sent to ${r.to} (${r.playlist}). ${r.remaining} left.` }); router.refresh(); }
      if (r.state === "failed") { add({ tone: "bad", text: `Failed for ${r.to}: ${r.error}` }); router.refresh(); }
      if (r.state === "sent" || r.state === "failed") { if (r.remaining === 0) return finish({ tone: "ok", text: "Done: all selected emails have been sent." }); }
      await wait(r.waitSeconds);
    }
  }

  const left = Math.max(0, daily - today);
  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        <span className="text-2xl font-semibold tabular-nums text-fg">{queued}</span> selected email{queued === 1 ? "" : "s"} ready.
        <span className="block text-xs text-fg-subtle">{today} of {daily} sent in the last 24 hours · {left} left today · {intervalSeconds} s between emails</span>
      </p>
      {running ? (
        <div className="space-y-3">
          <p role="status" className="text-sm text-fg">{countdown > 0 ? `Next email in ${countdown} s…` : "Sending…"}</p>
          <Button type="button" variant="secondary" onClick={() => { stop.current = true; }}><Square className="h-4 w-4" /> Stop</Button>
        </div>
      ) : armed ? (
        <div className="space-y-2">
          <p className="text-xs text-warning">Send {Math.min(queued, left)} email{Math.min(queued, left) === 1 ? "" : "s"} to curators now?</p>
          <div className="flex gap-2">
            <Button key="confirm" type="button" onClick={run}><Send className="h-4 w-4" /> Yes, send</Button>
            <Button key="cancel" type="button" variant="ghost" onClick={() => setArmed(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button key="arm" type="button" disabled={disabled || queued === 0 || left === 0} onClick={() => setArmed(true)}><Send className="h-4 w-4" /> Send all</Button>
      )}
      {log.length > 0 && (
        <ul aria-live="polite" className="max-h-60 space-y-1 overflow-y-auto border-t border-white/[0.06] pt-3 text-xs">
          {log.map((l, i) => <li key={i} className={l.tone === "ok" ? "text-success" : l.tone === "bad" ? "text-danger" : "text-fg-subtle"}>{l.text}</li>)}
        </ul>
      )}
    </div>
  );
}
