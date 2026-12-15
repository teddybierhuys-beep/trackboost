import "server-only";
import { z } from "zod";

/**
 * Server-side configuration. Secrets live only here and are never imported by
 * client components ("server-only" makes the build fail if someone tries).
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),

  // Payments: "test" = built-in test checkout, "stripe" = Stripe Checkout (test keys).
  PAYMENT_PROVIDER: z.enum(["test", "stripe"]).default("test"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  /** Safety switch. Live keys are refused unless this is exactly "true". */
  ALLOW_LIVE_PAYMENTS: z.enum(["true", "false"]).default("false"),

  // Email: "outbox" = stored in the database only, "resend" = send via Resend.
  EMAIL_PROVIDER: z.enum(["outbox", "resend"]).default("outbox"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("TrackBoost <no-reply@trackboost.example>"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(
        "Invalid environment configuration:\n" +
          parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"),
      );
    }
    cached = parsed.data;
  }
  return cached;
}

export const isDemoMode = () => env().DEMO_MODE === "true";
