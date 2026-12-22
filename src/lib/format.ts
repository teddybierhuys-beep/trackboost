export function money(cents: number | null | undefined, currency = "EUR") {
  if (cents === null || cents === undefined) return "—";
  return new Intl.NumberFormat("en-IE", { style: "currency", currency, minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

export const number = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("en-IE").format(n);

export const percent = (n: number | null) =>
  n === null ? "—" : `${(n * 100).toLocaleString("en-IE", { maximumFractionDigits: 2 })}%`;

export function date(value: Date | string | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? value + "T00:00:00Z" : value) : value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function dateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  // The server runs in UTC; show times in the Netherlands' time zone, where TrackBoost is based.
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }).format(new Date(value));
}

export const TIME_ZONE = "Europe/Amsterdam";

export function relative(value: Date | string) {
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return "just now";
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (diff < 3600) return plural(Math.floor(diff / 60), "minute");
  if (diff < 86400) return plural(Math.floor(diff / 3600), "hour");
  if (diff < 86400 * 2) return "yesterday";
  if (diff < 86400 * 30) return plural(Math.floor(diff / 86400), "day");
  return date(value);
}

/** "1 campaign", "3 campaigns". */
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
