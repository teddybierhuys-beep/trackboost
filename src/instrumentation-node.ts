/** Server start-up tasks (Node.js runtime only; imported from instrumentation.ts). */
export async function startNodeTasks() {
  // Background curator top-up: a few minutes after start, then every 2 hours. Runs inside the web
  // server (no extra Render service); an advisory lock keeps it to one instance at a time.
  if (process.env.CURATOR_BACKGROUND !== "false" && process.env.NODE_ENV === "production") {
    const run = async () => {
      try {
        const { topUpCurators } = await import("@/lib/curator-background");
        await topUpCurators();
      } catch (err) {
        console.error("[auto-curators] could not run", err);
      }
    };
    setTimeout(run, Number(process.env.CURATOR_BACKGROUND_FIRST_DELAY_MS ?? 3 * 60_000)).unref?.();
    setInterval(run, 2 * 3_600_000).unref?.();
  }

  // Log whether Stripe Tax is ready (visible in the Render logs).
  if (process.env.PAYMENT_PROVIDER !== "stripe") return;
  try {
    const { stripeTaxStatus } = await import("@/lib/payments/tax");
    const s = await stripeTaxStatus();
    console.info(`[stripe] Tax status: ${s.state}${s.missing.length ? ` (missing: ${s.missing.join(", ")})` : ""}`);
  } catch (err) {
    console.error("[stripe] tax status check failed", err);
  }
}
