// Spotify sign-in (Authorization Code with PKCE: no client secret needed) and
// a small Web API client. Tokens live in this browser's localStorage only.

const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ?? "";
const SCOPES = "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state";
const TOKEN_KEY = "mehfil.spotify.token";
const VERIFIER_KEY = "mehfil.spotify.verifier";

type Token = { access_token: string; refresh_token: string; expires_at: number };

export const spotifyConfigured = () => CLIENT_ID.length > 0;
const redirectUri = () => `${window.location.origin}/callback`;

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export async function login() {
  // Spotify rejects "localhost" redirect URIs; loopback IPs are allowed.
  if (window.location.hostname === "localhost") {
    window.location.href = window.location.href.replace("//localhost", "//127.0.0.1");
    return;
  }
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  localStorage.setItem(VERIFIER_KEY, verifier);
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: challenge,
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function tokenRequest(body: Record<string, string>): Promise<Token> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  });
  if (!res.ok) throw new Error(`Spotify token error ${res.status}: ${await res.text()}`);
  const j = await res.json();
  const prev = readToken();
  const token: Token = {
    access_token: j.access_token,
    refresh_token: j.refresh_token ?? prev?.refresh_token ?? "",
    expires_at: Date.now() + (j.expires_in - 60) * 1000,
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  return token;
}

export async function handleCallback(code: string) {
  const verifier = localStorage.getItem(VERIFIER_KEY) ?? "";
  await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier });
  localStorage.removeItem(VERIFIER_KEY);
}

function readToken(): Token | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? "null");
  } catch {
    return null;
  }
}

export const isLoggedIn = () => readToken() !== null;

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

let refreshing: Promise<Token> | null = null;
export async function getAccessToken(): Promise<string | null> {
  const t = readToken();
  if (!t) return null;
  if (Date.now() < t.expires_at) return t.access_token;
  refreshing ??= tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh_token }).finally(() => (refreshing = null));
  try {
    return (await refreshing).access_token;
  } catch {
    logout();
    return null;
  }
}

export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new Error("Not signed in to Spotify");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://api.spotify.com/v1${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
    });
    if (res.status === 429 && attempt < 3) {
      const wait = Number(res.headers.get("Retry-After") ?? "1");
      await new Promise((r) => setTimeout(r, Math.min(wait, 10) * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`Spotify ${res.status}: ${await res.text()}`);
    return (res.status === 204 || res.headers.get("content-length") === "0" ? undefined : await res.json().catch(() => undefined)) as T;
  }
}

// ---------- Catalogue ----------

export type SpImage = { url: string; width: number };
export type SpTrack = {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album?: { name: string; release_date: string; images: SpImage[] };
};
export type SpAlbum = {
  id: string;
  name: string;
  album_type: string;
  release_date: string;
  total_tracks: number;
  images: SpImage[];
};
type Page<T> = { items: T[]; next: string | null; total: number };

const smallest = (imgs: SpImage[] = [], min = 160) =>
  [...imgs].sort((a, b) => a.width - b.width).find((i) => i.width >= min)?.url ?? imgs[0]?.url;
export const albumArt = smallest;

export async function searchTracks(q: string, offset = 0) {
  const r = await api<{ tracks: Page<SpTrack> }>(
    `/search?type=track&limit=10&offset=${offset}&market=from_token&q=${encodeURIComponent(q)}`,
  );
  return r.tracks;
}

let jagjitId: string | null = null;
export async function jagjitArtistId() {
  if (jagjitId) return jagjitId;
  const r = await api<{ artists: Page<{ id: string; name: string; followers?: { total: number } }> }>(
    `/search?type=artist&limit=10&q=${encodeURIComponent("Jagjit Singh")}`,
  );
  const exact = r.artists.items.filter((a) => a.name.toLowerCase() === "jagjit singh");
  jagjitId = (exact[0] ?? r.artists.items[0])?.id ?? null;
  if (!jagjitId) throw new Error("Jagjit Singh not found on Spotify");
  return jagjitId;
}

/** One page of the discography (albums, singles, compilations), newest first as Spotify returns it. */
export async function discographyPage(offset: number, groups = "album,single,compilation") {
  const id = await jagjitArtistId();
  return api<Page<SpAlbum>>(`/artists/${id}/albums?include_groups=${groups}&market=from_token&limit=10&offset=${offset}`);
}

export async function albumTracks(albumId: string) {
  const all: SpTrack[] = [];
  let path: string | null = `/albums/${albumId}/tracks?market=from_token&limit=50`;
  while (path) {
    const page: Page<SpTrack> = await api<Page<SpTrack>>(path);
    all.push(...page.items);
    path = page.next ? page.next.replace("https://api.spotify.com/v1", "") : null;
  }
  return all;
}

const resolved = new Map<string, SpTrack | null>();
/** Find the Spotify track for a programme song by title. */
export async function findTrack(key: string, title: string, artist = "Jagjit Singh") {
  if (resolved.has(key)) return resolved.get(key) ?? null;
  const strict = await searchTracks(`track:${title} artist:${artist}`);
  let hit = strict.items[0];
  if (!hit) hit = (await searchTracks(`${title} ${artist}`)).items[0];
  resolved.set(key, hit ?? null);
  return hit ?? null;
}
