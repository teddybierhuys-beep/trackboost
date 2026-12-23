import "server-only";
import { env } from "@/lib/env";
import { stripe } from "./stripe";

export type TaxStatus = { state: "active" | "pending" | "off" | "error"; missing: string[] };

let cache: { at: number; value: TaxStatus } | null = null;

/**
 * Whether Stripe Tax is ready to calculate VAT (checked with Stripe, cached 10 minutes).
 * "pending" means Stripe still needs details (listed in `missing`), e.g. the head office address.
 */
export async function stripeTaxStatus(): Promise<TaxStatus> {
  if (env().PAYMENT_PROVIDER !== "stripe" || env().STRIPE_AUTOMATIC_TAX !== "true") return { state: "off", missing: [] };
  if (cache && Date.now() - cache.at < 600_000) return cache.value;
  let value: TaxStatus;
  try {
    const s = await stripe().tax.settings.retrieve();
    value = { state: s.status === "active" ? "active" : "pending", missing: s.status_details?.pending?.missing_fields ?? [] };
  } catch (err) {
    console.error("[stripe] could not read Tax settings", err);
    value = { state: "error", missing: [] };
  }
  cache = { at: Date.now(), value };
  return value;
}
