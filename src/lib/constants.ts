export const GENRES = [
  "Afrobeats", "Alternative", "Ambient", "Blues", "Classical", "Country", "Dance", "Drum & Bass",
  "Electronic", "Folk", "Funk", "Gospel", "Hip-Hop", "House", "Indie", "Jazz", "K-Pop", "Latin",
  "Lo-fi", "Metal", "Pop", "Punk", "R&B", "Reggae", "Reggaeton", "Rock", "Singer-Songwriter",
  "Soul", "Techno", "Trap", "World", "Other",
] as const;

/** ISO 3166-1 alpha-2 codes with English names. */
export const COUNTRIES: Record<string, string> = {
  AR: "Argentina", AU: "Australia", AT: "Austria", BE: "Belgium", BR: "Brazil", BG: "Bulgaria",
  CA: "Canada", CL: "Chile", CO: "Colombia", HR: "Croatia", CZ: "Czechia", DK: "Denmark",
  EE: "Estonia", FI: "Finland", FR: "France", DE: "Germany", GH: "Ghana", GR: "Greece",
  HU: "Hungary", IS: "Iceland", IN: "India", ID: "Indonesia", IE: "Ireland", IL: "Israel",
  IT: "Italy", JP: "Japan", KE: "Kenya", LV: "Latvia", LT: "Lithuania", LU: "Luxembourg",
  MY: "Malaysia", MX: "Mexico", MA: "Morocco", NL: "Netherlands", NZ: "New Zealand", NG: "Nigeria",
  NO: "Norway", PE: "Peru", PH: "Philippines", PL: "Poland", PT: "Portugal", RO: "Romania",
  SG: "Singapore", SK: "Slovakia", SI: "Slovenia", ZA: "South Africa", KR: "South Korea",
  ES: "Spain", SR: "Suriname", SE: "Sweden", CH: "Switzerland", TH: "Thailand", TR: "Türkiye",
  UA: "Ukraine", AE: "United Arab Emirates", GB: "United Kingdom", US: "United States",
  VN: "Vietnam",
};

/** Outreach packages promise at least this many curators contacted, or the fee back. */
export const OUTREACH_MIN_CURATORS = 20;

/** What came of a sent pitch (entered by staff, shown to the artist). */
export const PITCH_OUTCOMES = { replied: "Replied", added: "Added to playlist", declined: "Not a fit" } as const;
export type PitchOutcome = keyof typeof PITCH_OUTCOMES;

/** Package name used for TrackBoost's own releases (no payment). */
export const OWN_RELEASE_PACKAGE = "Own release (internal)";

export const CAMPAIGN_STATUSES = [
  "draft", "submitted", "under_review", "approved", "in_progress", "completed", "rejected",
] as const;

export const STATUS_LABEL: Record<(typeof CAMPAIGN_STATUSES)[number], string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  approved: "Approved",
  in_progress: "In progress",
  completed: "Completed",
  rejected: "Rejected",
};

export const ACTIVE_STATUSES = ["submitted", "under_review", "approved", "in_progress"] as const;

export const ARTWORK_MAX_BYTES = 5 * 1024 * 1024;
export const REPORT_MAX_BYTES = 10 * 1024 * 1024;
