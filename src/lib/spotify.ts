import "server-only";
import { env } from "@/lib/env";

/**
 * Minimal client for the OFFICIAL Spotify Web API with Client Credentials:
 * public data only (search, playlist details), no listener accounts, nothing is
 * ever added to playlists. Keys come from SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET.
 */
export class SpotifyError extends Error {}

export const spotifyConfigured = () => !!(env().SPOTIFY_CLIENT_ID && env().SPOTIFY_CLIENT_SECRET);

let token: { value: string; expires: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.expires > Date.now() + 30_000) return token.value;
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = env();
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET) throw new SpotifyError("Spotify keys are not set (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET).");
  const res = await fetch(`${env().SPOTIFY_ACCOUNTS_URL}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new SpotifyError(`Spotify refused the keys (${res.status}). Check SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Render.`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, expires: Date.now() + body.expires_in * 1000 };
  return token.value;
}

/** GET request with polite retries on rate limits. Returns null for 403/404. */
async function api<T>(path: string, params: Record<string, string | number>): Promise<T | null> {
  const url = new URL(`${env().SPOTIFY_API_URL}/v1/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${await accessToken()}` }, signal: AbortSignal.timeout(15000) });
    if (res.status === 429) {
      const wait = Number(res.headers.get("Retry-After") ?? "3");
      if (wait > 20) throw new SpotifyError("Spotify asks us to slow down for a while (daily limit). Try again later.");
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (res.status === 401) { token = null; continue; }
    if (res.status === 403 || res.status === 404) return null;
    if (!res.ok) throw new SpotifyError(`Spotify error ${res.status}.`);
    return (await res.json()) as T;
  }
  return null;
}

export type SpotifyPlaylist = {
  id: string;
  name: string;
  description: string;
  url: string;
  ownerId: string;
  ownerName: string;
  tracks: number | null;
  followers: number | null;
};

type RawPlaylist = {
  id: string; name?: string; description?: string;
  external_urls?: { spotify?: string };
  owner?: { id?: string; display_name?: string };
  tracks?: { total?: number }; items?: { total?: number };
};

/** Searches public playlists (Spotify returns at most 10 per page). */
export async function searchPlaylists(q: string, opts: { market?: string; pages?: number; startPage?: number } = {}): Promise<SpotifyPlaylist[]> {
  const out: SpotifyPlaylist[] = [];
  const first = opts.startPage ?? 0;
  for (let page = first; page < first + (opts.pages ?? 2); page++) {
    const data = await api<{ playlists?: { items?: (RawPlaylist | null)[] } }>("search", {
      q, type: "playlist", limit: 10, offset: page * 10, ...(opts.market ? { market: opts.market } : {}),
    });
    const items = data?.playlists?.items ?? [];
    for (const p of items) {
      if (!p?.id) continue;
      out.push({
        id: p.id,
        name: p.name ?? "",
        description: p.description ?? "",
        url: p.external_urls?.spotify ?? `https://open.spotify.com/playlist/${p.id}`,
        ownerId: p.owner?.id ?? "",
        ownerName: p.owner?.display_name ?? "",
        tracks: (p.items ?? p.tracks)?.total ?? null,
        followers: null,
      });
    }
    if (items.length < 10) break;
  }
  return out;
}

/** Title and artist names of one track (null if Spotify doesn't know it). */
const trackCache = new Map<string, { at: number; info: { name: string; artists: string } }>();
export async function trackInfo(id: string): Promise<{ name: string; artists: string } | null> {
  const hit = trackCache.get(id);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.info;
  const t = await api<{ name?: string; artists?: { name?: string }[] }>(`tracks/${id}`, {});
  if (!t?.name) return null;
  const names = (t.artists ?? []).map((a) => a.name).filter((n): n is string => Boolean(n));
  const artists = names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : (names[0] ?? "");
  const info = { name: t.name, artists };
  trackCache.set(id, { at: Date.now(), info });
  return info;
}

/** Follower count and full description of one playlist. */
export async function playlistDetails(id: string): Promise<{ followers: number | null; description: string | null }> {
  const d = await api<{ followers?: { total?: number }; description?: string }>(`playlists/${id}`, { fields: "followers.total,description" });
  return { followers: d?.followers?.total ?? null, description: d?.description ?? null };
}
