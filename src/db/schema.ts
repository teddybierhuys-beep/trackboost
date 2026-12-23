/**
 * TrackBoost database schema (PostgreSQL, via Drizzle ORM).
 *
 * Every table is created by the SQL migrations in /drizzle. When you change this
 * file, run `npm run db:generate` to create a new migration, then `npm run db:migrate`.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ----------------------------------------------------------------- enums */

/** artist = customer, manager = campaign manager (staff), admin = full access (staff). */
export const userRole = pgEnum("user_role", ["artist", "manager", "admin"]);

export const campaignStatus = pgEnum("campaign_status", [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "in_progress",
  "completed",
  "rejected",
]);

export const tokenType = pgEnum("token_type", ["verify_email", "reset_password"]);

export const updateVisibility = pgEnum("update_visibility", ["artist", "internal"]);
export const updateKind = pgEnum("update_kind", ["status_change", "progress", "note", "report"]);

/** Where a metric came from. Never shown without this label. */
export const metricSource = pgEnum("metric_source", ["ad_platform", "manual", "integration"]);

export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "refunded",
  "partially_refunded",
]);

export const paymentProvider = pgEnum("payment_provider", ["test", "stripe"]);
export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "succeeded",
  "failed",
  "cancelled",
  "refunded",
  "partially_refunded",
]);

export const emailStatus = pgEnum("email_status", ["queued", "sent", "logged", "failed"]);
export const contactStatus = pgEnum("contact_status", ["new", "read", "archived"]);
/** A pitch email to a playlist curator. "sending" reserves a send slot while the email goes out. */
export const pitchStatus = pgEnum("pitch_status", ["draft", "sending", "sent", "failed", "skipped"]);

/* ---------------------------------------------------------------- tables */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("artist"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`)],
);

export const artistProfiles = pgTable("artist_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  artistName: text("artist_name").notNull(),
  country: text("country"),
  genre: text("genre"),
  spotifyUrl: text("spotify_url"),
  instagramUrl: text("instagram_url"),
  tiktokUrl: text("tiktok_url"),
  bio: text("bio"),
  ...timestamps,
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 hash of the cookie token. The raw token is never stored. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: tokenType("type").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auth_tokens_hash_unique").on(t.tokenHash)],
);

export const packages = pgTable("packages", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull().default("EUR"),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  adSpendIncluded: boolean("ad_spend_included").notNull().default(false),
  adSpendNote: text("ad_spend_note").notNull().default(""),
  /** "marketing" (ads, may need ad budget) or "outreach" (curator pitching only, no ads). */
  kind: text("kind").notNull().default("marketing"),
  durationDays: integer("duration_days").notNull().default(28),
  isActive: boolean("is_active").notNull().default(true),
  isHighlighted: boolean("is_highlighted").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  purpose: text("purpose").notNull(), // "artwork" | "report"
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human-friendly unique ID shown to artists, e.g. TB-7K4M9Q. */
    reference: text("reference").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    packageId: uuid("package_id").references(() => packages.id, { onDelete: "set null" }),
    /** Snapshot of the package at submission, so later price edits never change history. */
    packageName: text("package_name").notNull(),
    packagePriceCents: integer("package_price_cents").notNull(),
    name: text("name").notNull(),
    artistName: text("artist_name").notNull(),
    spotifyTrackUrl: text("spotify_track_url").notNull(),
    genre: text("genre").notNull(),
    targetCountries: jsonb("target_countries").$type<string[]>().notNull().default([]),
    audienceDescription: text("audience_description").notNull(),
    goals: text("goals").notNull(),
    /** Optional planned (or past) release date, used for the artist's release plan and in pitches. */
    releaseDate: date("release_date"),
    artworkFileId: uuid("artwork_file_id").references(() => files.id, { onDelete: "set null" }),
    status: campaignStatus("status").notNull().default("draft"),
    managerId: uuid("manager_id").references(() => users.id, { onDelete: "set null" }),
    startDate: date("start_date"),
    endDate: date("end_date"),
    /** 0–100, set by staff to show delivery progress. */
    progress: integer("progress").notNull().default(0),
    /** Last automatic curator search (background top-up to the target). */
    curatorsSearchedAt: timestamp("curators_searched_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("campaigns_user_idx").on(t.userId), index("campaigns_status_idx").on(t.status)],
);

export const campaignUpdates = pgTable(
  "campaign_updates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    kind: updateKind("kind").notNull(),
    /** "internal" updates are never shown to artists. */
    visibility: updateVisibility("visibility").notNull(),
    body: text("body").notNull(),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("campaign_updates_campaign_idx").on(t.campaignId)],
);

/**
 * Verified campaign metrics for one reporting period. Every row carries its
 * source, and nothing in the app ever generates these numbers itself.
 */
export const campaignMetrics = pgTable(
  "campaign_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    impressions: bigint("impressions", { mode: "number" }),
    clicks: bigint("clicks", { mode: "number" }),
    adSpendCents: bigint("ad_spend_cents", { mode: "number" }),
    spotifyProfileVisits: bigint("spotify_profile_visits", { mode: "number" }),
    source: metricSource("source").notNull(),
    /** e.g. "Meta Ads Manager export", "Entered from TikTok Ads report". */
    sourceDetail: text("source_detail").notNull(),
    enteredBy: uuid("entered_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("campaign_metrics_campaign_idx").on(t.campaignId)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(),
    /** Set null when an account is deleted: orders are kept for bookkeeping. */
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
    packageName: text("package_name").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("EUR"),
    status: orderStatus("status").notNull().default("pending"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("orders_user_idx").on(t.userId)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: paymentProvider("provider").notNull(),
    /** Provider's ID (Stripe Checkout Session id, or test-mode id). Never card data. */
    providerRef: text("provider_ref").notNull(),
    providerPaymentIntent: text("provider_payment_intent"),
    status: paymentStatus("status").notNull().default("pending"),
    amountCents: integer("amount_cents").notNull(),
    refundedCents: integer("refunded_cents").notNull().default(0),
    livemode: boolean("livemode").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("payments_provider_ref_unique").on(t.provider, t.providerRef)],
);

/** Processed webhook events, so each event is applied exactly once. */
export const paymentEvents = pgTable("payment_events", {
  id: text("id").primaryKey(),
  provider: paymentProvider("provider").notNull(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: contactStatus("status").notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Editable website content (homepage, services, FAQs, pricing notes, about). */
export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Every transactional email, whether or not a provider is configured. */
export const emailOutbox = pgTable("email_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  toEmail: text("to_email").notNull(),
  template: text("template").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  status: emailStatus("status").notNull().default("queued"),
  provider: text("provider").notNull(),
  providerId: text("provider_id"),
  error: text("error"),
  /** Latest delivery event reported by the provider (Resend webhook): delivered | delayed | bounced | complained. */
  deliveryStatus: text("delivery_status"),
  deliveryAt: timestamp("delivery_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

/**
 * Playlist curators who PUBLICLY invite submissions (submission_source says where).
 * We never pay curators and never promise placements; opted-out curators are never emailed.
 */
export const curators = pgTable(
  "curators",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    playlistName: text("playlist_name").notNull(),
    playlistUrl: text("playlist_url").notNull(),
    /** Where the curator publicly asks for submissions (URL or short description). Required. */
    submissionSource: text("submission_source").notNull(),
    genres: jsonb("genres").$type<string[]>().notNull().default([]),
    countries: jsonb("countries").$type<string[]>().notNull().default([]),
    /** Follower count as shown on Spotify when the curator was added; null = not known. */
    followers: integer("followers"),
    notes: text("notes").notNull().default(""),
    optedOut: boolean("opted_out").notNull().default(false),
    optedOutAt: timestamp("opted_out_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("curators_email_idx").on(t.email)],
);

/** One pitch email per curator per track: the unique index makes repeat pitches impossible. */
export const curatorPitches = pgTable(
  "curator_pitches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    curatorId: uuid("curator_id")
      .notNull()
      .references(() => curators.id, { onDelete: "cascade" }),
    /** Spotify track ID (22 chars), so the same song is never pitched twice to a curator. */
    trackId: text("track_id").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    selected: boolean("selected").notNull().default(true),
    status: pitchStatus("status").notNull().default("draft"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentBy: uuid("sent_by").references(() => users.id, { onDelete: "set null" }),
    error: text("error"),
    /** What came of a sent pitch, set by staff: replied | added | declined (null = no reply yet). */
    outcome: text("outcome"),
    /** The outbox row of the sent email, to match delivery events. */
    outboxId: uuid("outbox_id"),
    /** First reply found in the reply-to mailbox (read automatically). */
    replyAt: timestamp("reply_at", { withTimezone: true }),
    replySnippet: text("reply_snippet"),
    /** The reply seems to say the song was added; staff confirm by setting outcome. */
    replyMentionsAdded: boolean("reply_mentions_added").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("curator_pitches_curator_track_idx").on(t.curatorId, t.trackId),
    index("curator_pitches_campaign_idx").on(t.campaignId),
    index("curator_pitches_sent_idx").on(t.sentAt),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type ArtistProfile = typeof artistProfiles.$inferSelect;
export type Package = typeof packages.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type CampaignUpdate = typeof campaignUpdates.$inferSelect;
export type CampaignMetric = typeof campaignMetrics.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Curator = typeof curators.$inferSelect;
export type CuratorPitch = typeof curatorPitches.$inferSelect;
export type CampaignStatus = (typeof campaignStatus.enumValues)[number];
export type UserRole = (typeof userRole.enumValues)[number];
