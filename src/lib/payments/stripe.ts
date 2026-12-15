import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";

let client: Stripe | null = null;

/**
 * Stripe client with a hard safety switch: live keys (sk_live_…) are refused
 * unless ALLOW_LIVE_PAYMENTS=true. Only set that after explicit approval.
 */
export function stripe(): Stripe {
  const { STRIPE_SECRET_KEY, ALLOW_LIVE_PAYMENTS } = env();
  if (!STRIPE_SECRET_KEY) throw new Error("PAYMENT_PROVIDER=stripe but STRIPE_SECRET_KEY is not set.");
  assertKeyAllowed(STRIPE_SECRET_KEY, ALLOW_LIVE_PAYMENTS === "true");
  client ??= new Stripe(STRIPE_SECRET_KEY);
  return client;
}

export function assertKeyAllowed(key: string, allowLive: boolean) {
  const live = key.startsWith("sk_live_") || key.startsWith("rk_live_");
  if (live && !allowLive) {
    throw new Error("Refusing to use a LIVE Stripe key: live payments are disabled (ALLOW_LIVE_PAYMENTS is not true).");
  }
  if (!live && !key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
    throw new Error("STRIPE_SECRET_KEY does not look like a Stripe secret key.");
  }
}
