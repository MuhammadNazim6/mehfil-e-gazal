"use client";
/* eslint-disable @next/next/no-img-element -- remote album art and thumbnails from many hosts */

import { useEffect, useState } from "react";
import type { SpotifyStatus } from "@/hooks/useSpotifyPlayer";
import { albumArt, albumTracks, discographyPage, login, searchTracks, spotifyConfigured, type SpAlbum, type SpTrack } from "@/lib/spotify";
import { categories, moods, songs, type Category, type Mood } from "@/data/mehfil";
import { SPOTIFY_ENABLED } from "@/lib/features";
import { fromSong, fromSpotify, fromYouTube, type StageItem, type YtResult } from "@/lib/stage";
import { Cosmos } from "./Ornaments";

type Props = {
  spotifyStatus: SpotifyStatus;
  spotifyError: string | null;
  onPlay: (item: StageItem) => void;
  onQueue: (item: StageItem) => void;
  currentKey?: string;
};

const GROUPS = [
  { id: "album,single,compilation", label: "Sab" },
  { id: "album", label: "Albums" },
  { id: "single", label: "Singles" },
  { id: "compilation", label: "Compilations" },
  { id: "appears_on", label: "Saath mein" },
];

const ms = (n: number) => `${Math.floor(n / 60000)}:${String(Math.floor((n % 60000) / 1000)).padStart(2, "0")}`;

function TrackRow({ item, duration, onPlay, onQueue }: { item: StageItem; duration?: number; onPlay: Props["onPlay"]; onQueue: Props["onQueue"] }) {
  return (
    <li className="track">
      <button className="track-main" onClick={() => onPlay(item)} title="Abhi sunaiye">
        {item.image ? <img src={item.image} alt="" /> : <Cosmos size={36} />}
        <span>
          {item.title}
          <small>
            {item.singers}
            {item.source ? ` · ${item.source}` : ""}
            {item.year ? ` · ${item.year}` : ""}
          </small>
        </span>
      </button>
      {duration ? <span className="track-dur">{ms(duration)}</span> : null}
      <button className="track-add" onClick={() => onQueue(item)} title="Farmaish ki qataar mein">
        +
      </button>
    </li>
  );
}

function SpotifyPane({ onPlay, onQueue }: Pick<Props, "onPlay" | "onQueue">) {
  const [group, setGroup] = useState(GROUPS[0].id);
  const [albums, setAlbums] = useState<SpAlbum[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Record<string, SpTrack[]>>({});
  const [q, setQ] = useState("");
  const [onlyJagjit, setOnlyJagjit] = useState(true);
  const [results, setResults] = useState<SpTrack[] | null>(null);
  const [resultsTotal, setResultsTotal] = useState(0);
  const [lastQuery, setLastQuery] = useState("");

  const loadMore = async (g: string, offset: number, replace = false) => {
    setLoading(true);
    setError(null);
    try {
      const page = await discographyPage(offset, g);
      setAlbums((a) => (replace ? page.items : [...a, ...page.items]));
      setTotal(page.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Fetch the first page whenever the album group changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMore(group, 0, true);
  }, [group]);

  const toggleAlbum = async (a: SpAlbum) => {
    setOpen((o) => (o === a.id ? null : a.id));
    if (!tracks[a.id]) {
      try {
        const t = await albumTracks(a.id);
        setTracks((m) => ({ ...m, [a.id]: t }));
      } catch (e) {
        setError((e as Error).message);
      }
    }
  };

  const search = async (offset = 0) => {
    const query = offset === 0 ? (onlyJagjit ? `${q} artist:Jagjit Singh` : q) : lastQuery;
    if (!query.trim()) return;
    setLastQuery(query);
    try {
      const r = await searchTracks(query, offset);
      setResults((prev) => (offset === 0 ? r.items : [...(prev ?? []), ...r.items]));
      setResultsTotal(r.total);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          void search(0);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ghazal, nazm, bhajan, album… (e.g. Tumko dekha, Sajda, Kal chaudhvin)" />
        <label className="flex items-center gap-1 text-sm whitespace-nowrap">
          <input type="checkbox" checked={onlyJagjit} onChange={(e) => setOnlyJagjit(e.target.checked)} /> Sirf Jagjit
        </label>
        <button className="btn-gold !py-1.5 !px-4">Dhoondhiye</button>
      </form>

      {results && (
        <div className="mt-3">
          <p className="eyebrow">Talaash ke nateeje · {resultsTotal}</p>
          <ul className="tracks">
            {results.map((t) => (
              <TrackRow key={t.id} item={fromSpotify(t)} duration={t.duration_ms} onPlay={onPlay} onQueue={onQueue} />
            ))}
          </ul>
          {results.length < resultsTotal && (
            <button className="chip mt-2" onClick={() => void search(results.length)}>
              Aur nateeje
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-5 items-center">
        <p className="eyebrow mr-2">Poori discography · {total || "…"}</p>
        {GROUPS.map((g) => (
          <button key={g.id} className={`chip ${group === g.id ? "chip-on" : ""}`} onClick={() => setGroup(g.id)}>
            {g.label}
          </button>
        ))}
      </div>
      {error && <p className="text-sm mt-2 text-red-300">{error}</p>}

      <div className="albums">
        {albums.map((a) => (
          <div key={a.id} className={`album ${open === a.id ? "open" : ""}`}>
            <button className="album-head" onClick={() => void toggleAlbum(a)}>
              {albumArt(a.images, 200) ? <img src={albumArt(a.images, 200)} alt="" /> : <Cosmos size={60} />}
              <span className="album-name">{a.name}</span>
              <small>
                {a.release_date.slice(0, 4)} · {a.total_tracks} geet
              </small>
            </button>
            {open === a.id && (
              <ul className="tracks album-tracks">
                {(tracks[a.id] ?? []).map((t) => (
                  <TrackRow key={t.id} item={fromSpotify(t, a)} duration={t.duration_ms} onPlay={onPlay} onQueue={onQueue} />
                ))}
                {!tracks[a.id] && <li className="text-sm opacity-60 p-2">Khul raha hai…</li>}
                {tracks[a.id] && (
                  <li>
                    <button className="chip mt-1" onClick={() => tracks[a.id].forEach((t) => onQueue(fromSpotify(t, a)))}>
                      Poora album qataar mein
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>
        ))}
      </div>
      {albums.length < total && (
        <div className="text-center mt-4">
          <button className="btn-gold" disabled={loading} onClick={() => void loadMore(group, albums.length)}>
            {loading ? "Laa rahe hain…" : `Aur albums (${total - albums.length} baaki)`}
          </button>
        </div>
      )}
    </div>
  );
}

function YouTubePane({ onPlay, onQueue }: Pick<Props, "onPlay" | "onQueue">) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<YtResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noKey, setNoKey] = useState(false);

  const search = async () => {
    if (!q.trim()) return;
    setError(null);
    const res = await fetch(`/api/youtube?q=${encodeURIComponent(`${q} Jagjit Singh`)}`);
    if (res.status === 501) return setNoKey(true);
    const j = await res.json();
    if (!res.ok) return setError(j.error);
    setItems(j.items);
  };

  if (noKey)
    return (
      <div className="setup">
        <p>
          YouTube search needs a free YouTube Data API key. Create one in Google Cloud Console (enable <b>YouTube Data API v3</b>, then
          Credentials → API key), put it in <code>.env.local</code> as <code>YOUTUBE_API_KEY=…</code> and restart the dev server.
        </p>
        <p className="mt-2 opacity-70">Live concerts, Doordarshan recordings and rare private mehfils live here more than on Spotify.</p>
      </div>
    );

  return (
    <div>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Live concert, Royal Albert Hall, Doordarshan, a rare ghazal…" />
        <button className="btn-gold !py-1.5 !px-4">Dhoondhiye</button>
      </form>
      {error && <p className="text-sm mt-2 text-red-300">{error}</p>}
      {items && (
        <ul className="tracks mt-3">
          {items.map((v) => (
            <TrackRow key={v.id} item={fromYouTube(v)} onPlay={onPlay} onQueue={onQueue} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CataloguePane({ onPlay, onQueue, currentKey }: Pick<Props, "onPlay" | "onQueue" | "currentKey">) {
  const [cat, setCat] = useState<Category | "all">("all");
  const [mood, setMood] = useState<Mood | "all">("all");
  const [q, setQ] = useState("");

  const needle = q.trim().toLowerCase();
  const shown = songs.filter(
    (s) =>
      (cat === "all" || s.category === cat) &&
      (mood === "all" || s.mood === mood) &&
      (!needle || [s.title, s.poet, s.source, s.singers].some((f) => f?.toLowerCase().includes(needle))),
  );

  return (
    <div>
      <div className="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Geet, shayar, film ya album… (e.g. Gulzar, Arth, Chitra)" />
        <button className="chip" onClick={() => shown.forEach((s) => onQueue(fromSong(s)))} disabled={!shown.length}>
          Sab qataar mein ({shown.length})
        </button>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {(["all", ...Object.keys(categories)] as (Category | "all")[]).map((c) => (
          <button key={c} className={`chip ${cat === c ? "chip-on" : ""}`} onClick={() => setCat(c)}>
            {c === "all" ? "Sab" : categories[c]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mt-2">
        {(["all", ...Object.keys(moods)] as (Mood | "all")[]).map((m) => (
          <button
            key={m}
            className={`chip chip-sm ${mood === m ? "chip-on" : ""}`}
            style={m !== "all" ? { borderColor: moods[m].color } : undefined}
            onClick={() => setMood(m)}
          >
            {m === "all" ? "Har mood" : moods[m].label}
          </button>
        ))}
      </div>
      <ul className="tracks mt-4">
        {shown.map((s) => (
          <li key={s.id} className={`track ${currentKey === s.id ? "track-current" : ""}`}>
            <button className="track-main" onClick={() => onPlay(fromSong(s))} title="Abhi sunaiye">
              <span className="dot !w-3 !h-3" style={{ background: moods[s.mood].color }} />
              <span>
                {s.title}
                <small>
                  {[s.poet, s.source, s.year].filter(Boolean).join(" · ") || s.singers}
                  {s.youtubeId ? "" : " · (sirf link)"}
                </small>
              </span>
            </button>
            <button className="track-add" onClick={() => onQueue(fromSong(s))} title="Farmaish ki qataar mein">
              +
            </button>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="text-center opacity-60 mt-4">Is talaash mein kuch nahin mila.</p>}
    </div>
  );
}

type Tab = "sab" | "youtube" | "spotify";

export default function Khazana({ spotifyStatus, spotifyError, onPlay, onQueue, currentKey }: Props) {
  const [tab, setTab] = useState<Tab>("sab");
  const signedIn = spotifyStatus !== "signed-out";
  const tabs: [Tab, string][] = [
    ["sab", `Sab geet (${songs.length})`],
    ["youtube", "YouTube par dhoondhiye"],
    ...(SPOTIFY_ENABLED ? ([["spotify", "Spotify"]] as [Tab, string][]) : []),
  ];

  return (
    <section id="khazana" className="khazana">
      <p className="urdu text-2xl gold text-center">خزانہ</p>
      <h2 className="display text-3xl text-center">Jagjit Singh ka Khazana</h2>
      <p className="text-center italic opacity-70 mb-4">Ghalib se Gulzar tak, filmon se bhajan tak. Koi bhi geet chuniye, stage par bajega.</p>

      <div className="flex justify-center flex-wrap gap-2 mb-5">
        {tabs.map(([id, label]) => (
          <button key={id} className={`chip ${tab === id ? "chip-on" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "sab" ? (
        <CataloguePane onPlay={onPlay} onQueue={onQueue} currentKey={currentKey} />
      ) : tab === "youtube" ? (
        <YouTubePane onPlay={onPlay} onQueue={onQueue} />
      ) : !spotifyConfigured() ? (
        <div className="setup">
          <p>To open the full discography, connect your Spotify Premium account (one-time, about 5 minutes):</p>
          <ol className="list-decimal ml-6 mt-2 space-y-1">
            <li>
              Go to <b>developer.spotify.com/dashboard</b> → <b>Create app</b>.
            </li>
            <li>
              Redirect URI: <code>http://127.0.0.1:3456/callback</code>. Tick <b>Web API</b> and <b>Web Playback SDK</b>.
            </li>
            <li>
              Copy the <b>Client ID</b> into <code>.env.local</code> as <code>NEXT_PUBLIC_SPOTIFY_CLIENT_ID=…</code>
            </li>
            <li>
              Restart the dev server and open <code>http://127.0.0.1:3456</code>.
            </li>
          </ol>
        </div>
      ) : !signedIn ? (
        <div className="text-center">
          <button className="btn-gold" onClick={() => void login()}>
            Spotify se judiye
          </button>
          <p className="text-xs opacity-60 mt-2">Spotify Premium is needed to play full songs in the browser.</p>
        </div>
      ) : (
        <>
          {spotifyStatus === "connecting" && <p className="text-center text-sm opacity-70 mb-2">Spotify player jud raha hai…</p>}
          {spotifyStatus === "error" && <p className="text-center text-sm text-red-300 mb-2">{spotifyError}</p>}
          <SpotifyPane onPlay={onPlay} onQueue={onQueue} />
        </>
      )}
    </section>
  );
}
