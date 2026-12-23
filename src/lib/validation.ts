import { z } from "zod";
import { CAMPAIGN_STATUSES, COUNTRIES, GENRES } from "./constants";

const trimmed = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const optionalUrl = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null)
    .refine((v) => v === null || pattern.test(v), message)
    .nullable();

export const SPOTIFY_TRACK_RE =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/[A-Za-z0-9]{22}(?:\?.*)?$/;
/**
 * Turns the different ways people copy a Spotify track into one clean link:
 * "spotify:track:ID", links without https://, and links with "?si=…" tracking.
 * Anything else is returned trimmed, so validation can explain what's wrong.
 */
export function normalizeSpotifyTrackUrl(input: string): string {
  const v = input.trim();
  const uri = /^spotify:track:([A-Za-z0-9]{22})$/.exec(v);
  if (uri) return `https://open.spotify.com/track/${uri[1]}`;
  const m = /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/([A-Za-z0-9]{22})(?:[?#].*)?$/i.exec(v);
  if (m) return `https://open.spotify.com/track/${m[1]}`;
  return v;
}

export const SPOTIFY_ARTIST_RE =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?artist\/[A-Za-z0-9]{22}(?:\?.*)?$/;
const INSTAGRAM_RE = /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?(\?.*)?$/;
const TIKTOK_RE = /^https:\/\/(www\.)?tiktok\.com\/@[A-Za-z0-9._]{1,30}\/?(\?.*)?$/;

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

export const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use at most 128 characters.")
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), "Use at least one letter and one number.");

export const registerSchema = z
  .object({
    artistName: trimmed(80).min(1, "Enter your artist name."),
    email,
    password,
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", { error: "Please accept the terms and privacy policy." }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(128) });

export const resetSchema = z
  .object({ token: z.string().min(10).max(200), password, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const profileSchema = z.object({
  artistName: trimmed(80).min(1, "Enter your artist name."),
  country: z
    .string()
    .transform((v) => v || null)
    .refine((v) => v === null || v in COUNTRIES, "Pick a country from the list.")
    .nullable(),
  genre: z
    .string()
    .transform((v) => v || null)
    .refine((v) => v === null || (GENRES as readonly string[]).includes(v), "Pick a genre from the list.")
    .nullable(),
  spotifyUrl: optionalUrl(SPOTIFY_ARTIST_RE, "Use your Spotify artist link, e.g. https://open.spotify.com/artist/…"),
  instagramUrl: optionalUrl(INSTAGRAM_RE, "Use a link like https://instagram.com/yourname"),
  tiktokUrl: optionalUrl(TIKTOK_RE, "Use a link like https://tiktok.com/@yourname"),
  bio: trimmed(1000).transform((v) => v || null).nullable(),
});

export const campaignSchema = z.object({
  packageId: z.uuid("Choose a package."),
  name: trimmed(100).min(2, "Give your campaign a name (e.g. the track title)."),
  artistName: trimmed(80).min(1, "Enter the artist name."),
  spotifyTrackUrl: z
    .string()
    .transform(normalizeSpotifyTrackUrl)
    .pipe(z.string().max(300).regex(SPOTIFY_TRACK_RE, "Use a Spotify track link, e.g. https://open.spotify.com/track/…")),
  genre: z.enum(GENRES, { error: "Choose a genre." }),
  targetCountries: z
    .array(z.string().refine((c) => c in COUNTRIES, "Unknown country."))
    .min(1, "Choose at least one target country.")
    .max(15, "Choose at most 15 countries."),
  audienceDescription: trimmed(1500).min(20, "Describe your ideal audience in at least 20 characters."),
  goals: trimmed(1500).min(20, "Describe your goals in at least 20 characters."),
  releaseDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use a valid date.")
    .optional()
    .transform((v) => v || null),
});

/** Admin shortcut for TrackBoost's own releases: only the essentials. */
export const ownReleaseSchema = z.object({
  spotifyTrackUrl: campaignSchema.shape.spotifyTrackUrl,
  genre: campaignSchema.shape.genre,
  targetCountries: campaignSchema.shape.targetCountries,
  name: trimmed(100),
  artistName: trimmed(80),
});

export const contactSchema = z.object({
  name: trimmed(100).min(2, "Enter your name."),
  email,
  subject: trimmed(150).min(3, "Enter a subject."),
  message: trimmed(5000).min(20, "Write at least 20 characters."),
  // Honeypot: real visitors never fill this hidden field.
  website: z.string().max(0).optional().or(z.literal("")),
});

export const packageSchema = z.object({
  name: trimmed(60).min(2),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and dashes."),
  tagline: trimmed(160),
  price: z.coerce.number().min(0).max(100000),
  features: z.array(trimmed(200).min(1)).min(1, "Add at least one included service.").max(20),
  adSpendIncluded: z.boolean(),
  adSpendNote: trimmed(300),
  durationDays: z.coerce.number().int().min(1).max(365),
  isActive: z.boolean(),
  isHighlighted: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(1000),
});

const optionalCount = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(/[\s,]/g, ""))))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0), "Use a whole number of 0 or more.")
  .nullable();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");

export const metricSchema = z
  .object({
    periodStart: isoDate,
    periodEnd: isoDate,
    impressions: optionalCount,
    clicks: optionalCount,
    adSpend: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Math.round(Number(v.replace(",", ".")) * 100)))
      .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Use an amount of 0 or more.")
      .nullable(),
    spotifyProfileVisits: optionalCount,
    source: z.enum(["ad_platform", "manual", "integration"]),
    sourceDetail: trimmed(200).min(3, "Say where these numbers come from (e.g. Meta Ads Manager export)."),
  })
  .refine((d) => d.periodEnd >= d.periodStart, { path: ["periodEnd"], message: "End date is before start date." })
  .refine((d) => d.clicks === null || d.impressions === null || d.clicks <= d.impressions, {
    path: ["clicks"],
    message: "Clicks cannot exceed impressions.",
  })
  .refine(
    (d) => [d.impressions, d.clicks, d.adSpend, d.spotifyProfileVisits].some((v) => v !== null),
    { path: ["impressions"], message: "Enter at least one metric." },
  );

export const statusSchema = z.enum(CAMPAIGN_STATUSES);

/** Turns a ZodError into { field: firstMessage }. */
export const SPOTIFY_PLAYLIST_RE =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?playlist\/[A-Za-z0-9]{22}(?:\?.*)?$/;

export const curatorSchema = z.object({
  name: trimmed(120).min(1, "Enter the curator's name."),
  email,
  playlistName: trimmed(200).min(1, "Enter the playlist name."),
  playlistUrl: z.string().trim().max(300).regex(SPOTIFY_PLAYLIST_RE, "Use a Spotify playlist link, e.g. https://open.spotify.com/playlist/…"),
  submissionSource: trimmed(500).min(5, "Say where the curator publicly asks for submissions (link or short note)."),
  genres: z.array(z.string().refine((g) => (GENRES as readonly string[]).includes(g), "Unknown genre.")).max(10),
  countries: z.array(z.string().refine((c) => c in COUNTRIES, "Unknown country.")).max(30),
  followers: optionalCount,
  notes: trimmed(2000),
});

export const pitchEditSchema = z.object({
  subject: trimmed(200).min(3, "Enter a subject."),
  body: z.string().trim().min(20, "The message is too short.").max(5000, "Keep the message under 5000 characters."),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
