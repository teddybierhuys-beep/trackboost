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
  /** Let Stripe Tax add VAT (prices are VAT-inclusive). Turn on only after Stripe Tax is set up. */
  STRIPE_AUTOMATIC_TAX: z.enum(["true", "false"]).default("false"),
  /** Safety switch. Live keys are refused unless this is exactly "true". */
  ALLOW_LIVE_PAYMENTS: z.enum(["true", "false"]).default("false"),

  // Email: "outbox" = stored in the database only, "resend" = send via Resend.
  EMAIL_PROVIDER: z.enum(["outbox", "resend"]).default("outbox"),
  RESEND_API_KEY: z.string().optional(),
  /** Signing secret of the Resend webhook (whsec_…), for delivery/bounce events. */
  RESEND_WEBHOOK_SECRET: z.string().optional(),
  /** Mailbox that receives replies (EMAIL_REPLY_TO), read-only, to spot curator replies. */
  IMAP_HOST: z.string().default("imap.transip.email"),
  IMAP_PORT: z.coerce.number().int().default(993),
  IMAP_USER: z.string().optional(),
  IMAP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().default("TrackBoost <no-reply@trackboost.example>"),
  /** Where curator replies to pitch emails go (e.g. your team inbox). Optional. */
  EMAIL_REPLY_TO: z.string().optional(),
  /** Team inbox for notifications (new paid campaign, contact form). Defaults to EMAIL_REPLY_TO. */
  STAFF_NOTIFY_EMAIL: z.union([z.literal(""), z.email("STAFF_NOTIFY_EMAIL must be an email address")]).optional(),

  // Spotify Web API (Client Credentials, public data only) for "Find curators".
  SPOTIFY_CLIENT_ID: z.string().optional(),
  SPOTIFY_CLIENT_SECRET: z.string().optional(),
  /** Only for automated tests (a fake Spotify server). Leave unset in production. */
  SPOTIFY_ACCOUNTS_URL: z.string().url().default("https://accounts.spotify.com"),
  SPOTIFY_API_URL: z.string().url().default("https://api.spotify.com"),

  // Curator pitch emails: safety limits for the "Send all" button.
  PITCH_DAILY_LIMIT: z.coerce.number().int().min(1).max(200).default(20),
  PITCH_INTERVAL_SECONDS: z.coerce.number().int().min(0).max(3600).default(30),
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
