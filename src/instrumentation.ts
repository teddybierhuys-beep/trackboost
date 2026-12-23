/** Runs once when the server starts: logs whether Stripe Tax is ready (visible in the Render logs). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.PAYMENT_PROVIDER !== "stripe") return;
  try {
    const { stripeTaxStatus } = await import("@/lib/payments/tax");
    const s = await stripeTaxStatus();
    console.info(`[stripe] Tax status: ${s.state}${s.missing.length ? ` (missing: ${s.missing.join(", ")})` : ""}`);
  } catch (err) {
    console.error("[stripe] tax status check failed", err);
  }
}
