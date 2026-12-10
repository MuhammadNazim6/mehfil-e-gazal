"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ashaar, mehfil, moods, songs as allSongs, type Daur, type Sher, type Song } from "@/data/mehfil";
import { useBayaaz } from "@/hooks/useBayaaz";
import { useSpotifyPlayer } from "@/hooks/useSpotifyPlayer";
import { useFiza } from "@/hooks/useFiza";
import { useNeend, type NeendMode } from "@/hooks/useNeend";
import { useYouTubePlayer } from "@/hooks/useYouTubePlayer";
import { SPOTIFY_ENABLED } from "@/lib/features";
import { albumArt, findTrack } from "@/lib/spotify";
import { fromSong, type StageItem } from "@/lib/stage";
import Baithak from "./Baithak";
import Daad, { daadEnabled, daadLink } from "./Daad";
import Khazana from "./Khazana";
import LafzText from "./Lafz";
import NazrBanaiye, { nazrDaur, readLink, type Nazr } from "./Nazr";
import Postcard from "./Postcard";
import { Cosmos, Dahlia, Diya, Marigold, Paisley, PaisleyBorder, Shamaa } from "./Ornaments";

type Script = "urdu" | "roman" | "meaning";
type Bubble = { id: number; text: string; x: number };
type Engine = "spotify" | "file" | "youtube" | "none";
type Zariya = "youtube" | "spotify";

const toFlat = (daurs: Daur[]) => daurs.flatMap((d, daurIndex) => d.songs.map((song) => ({ item: fromSong(song), daurIndex })));

const ytSearch = (s: StageItem) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.title} ${s.singers}`)}`;

// Mir's farewell, for the end of the night (public domain).
const RUKHSAT_SHER = { roman: "Ab to jaate hain but-kade se Mir\nPhir milenge agar khuda laaya", poet: "Mir Taqi Mir" };

const NEEND: { mode: Exclude<NeendMode, null>; label: string }[] = [
  { mode: 15, label: "15 min" },
  { mode: 30, label: "30 min" },
  { mode: 60, label: "1 ghanta" },
  { mode: "song", label: "Is geet ke baad" },
];

const fmt = (t: number) => (Number.isFinite(t) && t > 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}` : "0:00");

export default function Mehfil() {
  const [entered, setEntered] = useState(false);
  const [index, setIndex] = useState(0);
  const [extra, setExtra] = useState<StageItem | null>(null); // a farmaish on stage
  const [queue, setQueue] = useState<StageItem[]>([]);
  const [nizamatFor, setNizamatFor] = useState<number | null>(null);
  const [wantPlay, setWantPlay] = useState(false);
  const [zariya, setZariya] = useState<Zariya>("youtube");
  const [files, setFiles] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Set<string>>(new Set()); // "yt:key" / "sp:key"
  const [spImage, setSpImage] = useState<Record<string, string>>({});
  const [audioState, setAudioState] = useState({ playing: false, cur: 0, dur: 0 });
  const [script, setScript] = useState<Script>("roman");
  const [dim, setDim] = useState(false);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [sherIndex, setSherIndex] = useState(0);
  const [rukhsat, setRukhsat] = useState(false); // the night is over
  const [nazr, setNazr] = useState<Nazr | null>(null); // a mehfil someone made for the visitor
  const [geetInvite, setGeetInvite] = useState<Song | null>(null); // a single shared song
  const [linkRead, setLinkRead] = useState(false);
  const [postcard, setPostcard] = useState<Sher | null>(null);
  const closePostcard = useCallback(() => setPostcard(null), []);

  const daurs = useMemo(() => (nazr ? [nazrDaur(nazr)] : mehfil), [nazr]);
  const flat = useMemo(() => toFlat(daurs), [daurs]);
  const audio = useRef<HTMLAudioElement>(null);
  const bubbleId = useRef(0);
  const [spResolved, setSpResolved] = useState<{ key: string; uri: string } | null>(null);

  const { item: programmeItem, daurIndex } = flat[index];
  const item = extra ?? programmeItem;
  const daur = daurs[daurIndex];
  const mood = item.mood ? moods[item.mood] : null;
  const spUri = spResolved?.key === item.key ? spResolved.uri : null;
  const fiza = useFiza();
  const bayaaz = useBayaaz();

  // ---- Navigation (declared before the players so they can call it on "ended") ----
  const goTo = useCallback(
    (next: number) => {
      const n = (next + flat.length) % flat.length;
      if (flat[n].daurIndex !== flat[index].daurIndex || n === 0) setNizamatFor(flat[n].daurIndex);
      setExtra(null);
      setIndex(n);
    },
    [index, flat],
  );

  const next = useCallback(() => {
    if (queue.length) {
      setExtra(queue[0]);
      setQueue((q) => q.slice(1));
    } else if (index + 1 >= flat.length) setRukhsat(true);
    else goTo(index + 1);
  }, [queue, goTo, index, flat.length]);

  const engineRef = useRef<Engine>("none");
  const clap = fiza.clap;
  const sleepAfterSong = useRef<() => boolean>(() => false); // set once the sleep timer exists, below
  const onEnded = useCallback(
    (from: Engine) => {
      if (engineRef.current !== from) return;
      clap(3.2, 18); // taaliyan as the song ends
      if (sleepAfterSong.current()) return;
      next();
    },
    [next, clap],
  );
  const markFailed = useCallback((k: string) => setFailed((f) => new Set(f).add(k)), []);

  const sp = useSpotifyPlayer(useCallback(() => onEnded("spotify"), [onEnded]));
  const { attach: ytAttach, ...yt } = useYouTubePlayer(
    useCallback(() => onEnded("youtube"), [onEnded]),
    useCallback(() => markFailed(`yt:${item.key}`), [markFailed, item.key]),
  );

  const engine: Engine =
    SPOTIFY_ENABLED && zariya === "spotify" && sp.status === "ready" && !failed.has(`sp:${item.key}`) && (item.spotifyUri || item.programme)
      ? "spotify"
      : item.src && files.has(item.key)
        ? "file"
        : item.youtubeId && !failed.has(`yt:${item.key}`)
          ? "youtube"
          : "none";

  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

  // A shared link: a whole mehfil made for someone (?songs=...), or one song (?geet=...).
  useEffect(() => {
    const { nazr: n, geet } = readLink(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect */
    if (n) setNazr(n);
    else if (geet) {
      setGeetInvite(geet);
      setExtra(fromSong(geet));
    }
    setLinkRead(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Remember the chosen source.
  useEffect(() => {
    const z = localStorage.getItem("mehfil.zariya");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (z === "spotify" || z === "youtube") setZariya(z);
  }, []);
  const chooseZariya = (z: Zariya) => {
    setZariya(z);
    localStorage.setItem("mehfil.zariya", z);
  };

  // Which local recordings exist in /public/songs? Keys are song ids.
  useEffect(() => {
    fetch("/api/songs")
      .then((r) => r.json() as Promise<{ files: string[] }>)
      .then(({ files: present }) => {
        const have = new Set(present.map((f) => `/songs/${f}`));
        setFiles(new Set(allSongs.filter((s) => have.has(fromSong(s).src!)).map((s) => s.id)));
      })
      .catch(() => {});
  }, []);

  // Rotate the footer sher.
  useEffect(() => {
    const t = setInterval(() => setSherIndex((i) => (i + 1) % ashaar.length), 12000);
    return () => clearInterval(t);
  }, []);

  const live = useRef({ wantPlay, nizamatFor });
  useEffect(() => {
    live.current = { wantPlay, nizamatFor };
  }, [wantPlay, nizamatFor]);

  // Load the current item into the chosen engine, and silence the others.
  useEffect(() => {
    const autoplay = live.current.wantPlay && live.current.nizamatFor === null;
    const a = audio.current;
    if (engine !== "file" && a) a.pause();
    if (engine !== "youtube") yt.stop();
    if (engine !== "spotify" && sp.status === "ready" && !sp.state.paused) void sp.pause();
    if (autoplay && engine !== "none") fiza.crackle();
    if (engine === "file" && a) {
      a.src = item.src!;
      a.load();
      if (autoplay) a.play().catch(() => {});
    } else if (engine === "youtube") {
      void yt.load(item.youtubeId!, autoplay);
    } else if (engine === "spotify") {
      let cancelled = false;
      (async () => {
        const uri = item.spotifyUri ?? (await findTrack(item.key, item.title))?.uri;
        if (cancelled) return;
        if (!uri) return markFailed(`sp:${item.key}`);
        setSpResolved({ key: item.key, uri });
        if (!item.image && !item.spotifyUri) {
          const t = await findTrack(item.key, item.title);
          const img = albumArt(t?.album?.images ?? []);
          if (img) setSpImage((m) => ({ ...m, [item.key]: img }));
        }
        if (live.current.wantPlay && live.current.nizamatFor === null) await sp.playUri(uri).catch(() => {});
      })();
      return () => {
        cancelled = true;
      };
    }
    // Only re-run when the item or engine changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.key, engine]);

  const isPlaying =
    engine === "file"
      ? audioState.playing
      : engine === "youtube"
        ? yt.playing
        : engine === "spotify"
          ? !sp.state.paused && spUri !== null && sp.state.uri === spUri
          : false;

  // The audience falls quiet when a song starts and talks again in the pauses.
  const setSongPlaying = fiza.setSongPlaying;
  useEffect(() => setSongPlaying(isPlaying), [isPlaying, setSongPlaying]);

  const time =
    engine === "file"
      ? { cur: audioState.cur, dur: audioState.dur }
      : engine === "youtube"
        ? yt.time
        : engine === "spotify"
          ? { cur: sp.state.position / 1000, dur: sp.state.duration / 1000 }
          : { cur: 0, dur: 0 };

  const start = () => {
    if (engine === "file") void audio.current?.play();
    else if (engine === "youtube") yt.play();
    else if (engine === "spotify" && spUri) {
      if (sp.state.uri === spUri && sp.state.position > 0) void sp.resume();
      else void sp.playUri(spUri);
    }
  };
  const stop = () => {
    audio.current?.pause();
    yt.pause();
    if (sp.status === "ready") void sp.pause();
  };

  const togglePlay = () => {
    if (isPlaying) {
      stop();
      setWantPlay(false);
    } else {
      setWantPlay(true);
      start();
    }
  };

  const seek = (s: number) => {
    if (engine === "file" && audio.current) audio.current.currentTime = s;
    else if (engine === "youtube") yt.seek(s);
    else if (engine === "spotify") void sp.seek(s);
  };

  const prev = () => (extra ? setExtra(null) : goTo(index - 1));

  // Entering a new daur pauses the music while the host speaks; so does the end of the night.
  useEffect(() => {
    if (nizamatFor === null && !rukhsat) return;
    audio.current?.pause();
    yt.pause();
    if (sp.status === "ready") void sp.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nizamatFor, rukhsat]);

  // Neend: the sleep timer fades the music out, then stops it and quiets the room.
  const neend = useNeend({
    fade: (level) => {
      if (audio.current) audio.current.volume = level;
      yt.setVolume(level);
    },
    sleep: () => {
      stop();
      setWantPlay(false);
      if (fiza.murmurOn) fiza.toggleMurmur();
      react("Shab bakhair ☾");
    },
  });
  useEffect(() => {
    sleepAfterSong.current = neend.songEnded;
  });

  // The shamaa burns down as the programme goes on.
  const songPart = !extra && time.dur > 0 ? Math.min(1, time.cur / time.dur) : 0;
  const waxLeft = rukhsat ? 0.04 : 1 - (index + songPart) / flat.length;
  const songsLeft = flat.length - index - (extra ? 0 : 1);

  const phirSe = () => {
    setRukhsat(false);
    setWantPlay(true);
    goTo(0);
  };

  const enter = () => {
    setEntered(true);
    setWantPlay(true);
    void sp.activate();
    if (geetInvite) start(); // a shared song plays straight away
    else setNizamatFor(0);
  };

  /** Leave a shared mehfil for the full evening. */
  const pooriMehfil = () => {
    window.history.replaceState(null, "", window.location.pathname);
    setNazr(null);
    setGeetInvite(null);
    setExtra(null);
    setRukhsat(false);
    setIndex(0);
    setNizamatFor(0);
  };

  const shareSong = async () => {
    const url = `${window.location.origin}/?geet=${encodeURIComponent(item.key)}`;
    const nav = navigator as Navigator & { share?: Navigator["share"] };
    if (nav.share) {
      await nav.share({ title: item.title, text: `${item.title} · Mehfil-e-Ghazal`, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      react("Link copy ho gaya");
    } catch {
      react("Copy nahin ho saka");
    }
  };
  const isCatalogue = allSongs.some((s) => s.id === item.key);

  const closeNizamat = () => {
    setNizamatFor(null);
    if (wantPlay) start();
  };

  const playNow = (it: StageItem) => {
    setWantPlay(true);
    setNizamatFor(null);
    setExtra(it);
    document.getElementById("stage")?.scrollIntoView({ behavior: "smooth" });
  };
  const enqueue = (it: StageItem) => {
    setQueue((q) => [...q, it]);
    react(`Farmaish: ${it.title.slice(0, 28)}`);
  };

  const react = (text: string) => {
    const id = ++bubbleId.current;
    setBubbles((b) => [...b, { id, text, x: 10 + Math.random() * 80 }]);
    setTimeout(() => setBubbles((b) => b.filter((x) => x.id !== id)), 2600);
    if (/^(Wah|Subhan|Kya baat)/.test(text)) fiza.clap(1.5);
    if (text.startsWith("Mukarrar")) {
      fiza.clap(2.4, 18);
      seek(0);
      setWantPlay(true);
      start();
    }
  };

  const petals = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        left: (i * 73) % 100,
        delay: (i * 1.7) % 14,
        duration: 12 + ((i * 3) % 9),
        kind: i % 3,
        size: 16 + ((i * 7) % 18),
      })),
    [],
  );

  const sher = item.sher;
  const scriptText = sher ? (script === "urdu" ? (sher.urdu ?? sher.roman) : script === "roman" ? sher.roman : sher.meaning) : null;
  const labelImage = item.image ?? spImage[item.key];

  return (
    <div className={`mehfil ${dim ? "dim" : ""}`}>
      <audio
        ref={audio}
        onPlay={() => setAudioState((s) => ({ ...s, playing: true }))}
        onPause={() => setAudioState((s) => ({ ...s, playing: false }))}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setAudioState((s) => ({ ...s, cur: el.currentTime, dur: el.duration }));
        }}
        onEnded={() => onEnded("file")}
      />

      {/* Audience reactions float above whatever part of the page is in view */}
      <div className="bubble-layer" aria-live="polite">
        {bubbles.map((b) => (
          <span key={b.id} className="bubble" style={{ left: `${b.x}%` }}>
            {b.text}
          </span>
        ))}
      </div>

      {/* Falling petals */}
      <div className="petals" aria-hidden>
        {petals.map((p, i) => (
          <span key={i} className="petal" style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s` }}>
            {p.kind === 0 ? <Cosmos size={p.size} /> : p.kind === 1 ? <Marigold size={p.size * 0.8} /> : <Cosmos size={p.size} color="#f6efe0" />}
          </span>
        ))}
      </div>

      {/* The curtain */}
      <div className={`parda ${entered ? "open" : ""}`}>
        <div className="parda-half left" />
        <div className="parda-half right" />
        {!entered && linkRead && (
          <div className="parda-card">
            <Paisley size={50} />
            {nazr ? (
              <>
                <p className="eyebrow mt-2">Ek mehfil, aapke naam</p>
                <h1 className="display text-5xl md:text-6xl">{nazr.to ? `${nazr.to} ke Liye` : "Aapke Liye"}</h1>
                <p className="italic opacity-80">
                  {nazr.from ? `${nazr.from} ki taraf se` : "Kisi apne ki taraf se"} · {nazr.songs.length} geet
                </p>
                {nazr.note && <p className="hand text-xl gold mt-4 max-w-md">“{nazr.note}”</p>}
              </>
            ) : geetInvite ? (
              <>
                <p className="eyebrow mt-2">Kisi ne aapko ek geet bheja hai</p>
                <h1 className="display text-4xl md:text-5xl">{geetInvite.title}</h1>
                <p className="italic opacity-80">{geetInvite.singers}</p>
              </>
            ) : (
              <>
                <p className="urdu text-3xl">محفلِ غزل</p>
                <h1 className="display text-5xl md:text-6xl">Mehfil-e-Ghazal</h1>
                <p className="italic opacity-80">Ek shaam, Jagjit Singh aur Gulzar ke naam</p>
              </>
            )}
            <button className="btn-gold mt-6" onClick={enter}>
              {geetInvite ? "Suniye" : "Mehfil shuru karein"}
            </button>
            <p className="mt-3 text-xs opacity-60">Roshni dheemi kijiye, chai haath mein rakhiye.</p>
          </div>
        )}
      </div>

      {/* Host's introduction before each daur */}
      {entered && nizamatFor !== null && (
        <div className="nizamat-overlay" onClick={closeNizamat}>
          <div className="nizamat-card" onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow">{daurs[nizamatFor].name}</p>
            <h2 className="display text-4xl">{daurs[nizamatFor].title}</h2>
            <div className="divider">
              <Dahlia size={28} />
            </div>
            {daurs[nizamatFor].nizamat.map((line, i) => (
              <p key={i} className="nizamat-line" style={{ animationDelay: `${0.4 + i * 1.4}s` }}>
                {line}
              </p>
            ))}
            <button
              className="btn-gold mt-6 nizamat-line"
              style={{ animationDelay: `${0.4 + daurs[nizamatFor].nizamat.length * 1.4}s` }}
              onClick={closeNizamat}
            >
              Irshaad farmaaiye
            </button>
          </div>
        </div>
      )}

      {/* The end of the night */}
      {rukhsat && (
        <div className="nizamat-overlay" onClick={() => setRukhsat(false)}>
          <div className="nizamat-card" onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow">Rukhsat</p>
            <h2 className="display text-4xl">Shab Bakhair</h2>
            <div className="divider">
              <Shamaa left={0.04} out className="shamaa-small" />
            </div>
            <p className="nizamat-line" style={{ animationDelay: "0.4s" }}>
              Shamaa bujh chuki hai, aur raat dhal gayi.
            </p>
            <p className="nizamat-line" style={{ animationDelay: "1.8s" }}>
              Aap aaye, mehfil roshan hui. Shukriya.
            </p>
            <p className="hand text-xl gold whitespace-pre-line nizamat-line" style={{ animationDelay: "3.2s" }}>
              <LafzText text={RUKHSAT_SHER.roman} />
            </p>
            <p className="text-sm opacity-70 nizamat-line" style={{ animationDelay: "3.6s" }}>
              — {RUKHSAT_SHER.poet}
            </p>
            <div className="flex gap-2 justify-center flex-wrap mt-6 nizamat-line" style={{ animationDelay: "4.6s" }}>
              <button className="btn-gold" onClick={phirSe}>
                Mehfil phir se sajaiye
              </button>
              <button className="chip" onClick={() => setRukhsat(false)}>
                Thodi der aur
              </button>
              {daadEnabled && (
                <a className="chip" href={daadLink()}>
                  ✉ Daad dijiye
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <PaisleyBorder />

      <header className="text-center px-4 pt-6">
        <p className="urdu text-2xl gold">محفلِ غزل</p>
        <h1 className="display text-4xl md:text-5xl">Mehfil-e-Ghazal</h1>
        <p className="italic opacity-75">
          Jagjit Singh · Gulzar · Ghalib · aur ek lambi raat ·{" "}
          <a href="#baithak" className="underline underline-offset-4 gold">
            Baithak ↓
          </a>{" "}
          ·{" "}
          <a href="#khazana" className="underline underline-offset-4 gold">
            Khazana ↓
          </a>{" "}
          ·{" "}
          <a href="#nazr" className="underline underline-offset-4 gold">
            Kisi ke naam ↓
          </a>
        </p>
      </header>

      <main className="layout">
        {/* Stage */}
        <section className="stage" id="stage">
          <div className="stage-lights" aria-hidden />
          <div className="diyas" aria-hidden>
            <Diya size={54} />
            <Diya size={54} />
          </div>

          <p className="eyebrow">{extra ? "Farmaish" : `${daur.name} · ${daur.title}`}</p>

          <div className="record-wrap">
            <Dahlia size={70} className="corner-flower tl" />
            <Cosmos size={56} className="corner-flower br" />
            <div className={`record ${isPlaying ? "spin" : ""}`}>
              <div
                className="record-label"
                style={{
                  background: labelImage ? `center / cover url(${labelImage})` : (mood?.color ?? "#5a1220"),
                }}
              >
                {!labelImage && mood && (
                  <>
                    <span className="urdu">{mood.urdu}</span>
                    <span className="text-[10px] tracking-widest uppercase">{mood.label}</span>
                  </>
                )}
              </div>
            </div>
            <div className={`tonearm ${isPlaying ? "on" : ""}`} aria-hidden />
          </div>

          <h2 className="display text-3xl md:text-4xl text-center mt-4">{item.title}</h2>
          <p className="text-center opacity-80">
            {item.poet && (
              <>
                Kalaam: <b>{item.poet}</b> ·{" "}
              </>
            )}
            Awaaz: {item.singers}
          </p>
          {(item.source || item.year) && (
            <p className="text-center text-sm opacity-60">{[item.source, item.year].filter(Boolean).join(", ")}</p>
          )}
          <p className="text-center text-xs opacity-50 mt-1">
            {engine === "spotify" ? "♫ Spotify" : engine === "file" ? "♫ Apni recording" : engine === "youtube" ? "♫ YouTube" : ""}
          </p>

          {/* Player */}
          <div className="player">
            <button className="ctl" onClick={prev} aria-label="Pichhla">
              ⏮
            </button>
            <button className="ctl big" onClick={togglePlay} aria-label={isPlaying ? "Rokiye" : "Chalaiye"} disabled={engine === "none"}>
              {isPlaying ? "❚❚" : "▶"}
            </button>
            <button className="ctl" onClick={next} aria-label="Agla">
              ⏭
            </button>
          </div>

          {engine !== "none" ? (
            <div className="progress">
              <span>{fmt(time.cur)}</span>
              <input type="range" min={0} max={time.dur || 0} step={0.5} value={Math.min(time.cur, time.dur || 0)} onChange={(e) => seek(Number(e.target.value))} />
              <span>{fmt(time.dur)}</span>
            </div>
          ) : (
            <p className="missing">
              {SPOTIFY_ENABLED && zariya === "spotify" && sp.status === "ready"
                ? "Spotify par yeh nahin mila, aur koi recording nahin hai. "
                : "This ghazal isn't available to play here yet. "}
              <a href={ytSearch(item)} target="_blank" rel="noreferrer">
                Search on YouTube ↗
              </a>
            </p>
          )}

          {/* The YouTube player lives in the old TV set; it stays mounted so it can be reused. */}
          <div className={`tv ${engine === "youtube" ? "" : "off"}`}>
            <div ref={ytAttach} className="tv-screen" />
            <span className="tv-label">Doordarshan</span>
          </div>

          {/* Audience */}
          <div className="audience">
            {["Wah! Wah!", "Subhan Allah", "Kya baat hai!", "Irshaad", "Mukarrar! ↺"].map((t) => (
              <button key={t} className="chip" onClick={() => react(t)}>
                {t}
              </button>
            ))}
          </div>
          {isCatalogue && (
            <p className="text-center mt-3">
              <button className="share-link" onClick={() => void shareSong()}>
                ↗ Yeh geet kisi ko bhejiye
              </button>
            </p>
          )}
        </section>

        {/* Diary page: the sher and a note */}
        <aside className="diary">
          {sher && (
            <div className="diary-tabs">
              {(["urdu", "roman", "meaning"] as Script[]).map((s) => (
                <button key={s} className={script === s ? "active" : ""} onClick={() => setScript(s)}>
                  {s === "urdu" ? "اردو" : s === "roman" ? "Roman" : "Matlab"}
                </button>
              ))}
            </div>
          )}
          {sher && scriptText ? (
            <>
              <p className={`sher ${script === "urdu" && sher.urdu ? "urdu" : "hand"}`} key={`${item.key}-${script}`}>
                {script === "roman" ? <LafzText text={scriptText} /> : scriptText}
              </p>
              <p className="sher-poet">— {sher.poet}</p>
              {script === "roman" && <p className="lafz-hint">Bindiyon waale lafz par tap kijiye, matlab dikhega</p>}
              <div className="diary-actions">
                <button className="heart" onClick={() => setPostcard(sher)}>
                  ✉ Postcard banaiye
                </button>
                <button className="heart" onClick={() => bayaaz.toggle(sher)} aria-label="Bayaaz mein likhiye">
                  {bayaaz.has(sher) ? "♥ Bayaaz mein hai" : "♡ Bayaaz mein likhiye"}
                </button>
              </div>
            </>
          ) : (
            <p className="hand text-xl opacity-80 pl-6" key={item.key}>
              {item.note ?? item.title}
            </p>
          )}
          {sher && <p className="text-sm italic opacity-70 mt-4 pl-6">{item.note}</p>}
          <Paisley size={40} className="diary-paisley" />
        </aside>

        {/* Programme */}
        <nav className="programme">
          <div className="shamaa-head">
            <Shamaa left={waxLeft} out={rukhsat} className="shamaa" />
            <div>
              <h3 className="display text-2xl">Aaj ki Mehfil</h3>
              <p className="text-sm opacity-70">
                {rukhsat ? "Shamaa bujh gayi. Shab bakhair." : songsLeft > 0 ? `Shamaa jal rahi hai · ${songsLeft} geet baaqi` : "Shamaa aakhri saans par · aakhri geet"}
              </p>
            </div>
          </div>

          {SPOTIFY_ENABLED && (
          <div className="zariya">
            <span className="eyebrow">Zariya</span>
            <button className={`chip ${zariya === "youtube" ? "chip-on" : ""}`} onClick={() => chooseZariya("youtube")}>
              YouTube
            </button>
            <button
              className={`chip ${zariya === "spotify" ? "chip-on" : ""}`}
              onClick={() => {
                chooseZariya("spotify");
                if (sp.status === "signed-out") document.getElementById("khazana")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Spotify {sp.status === "ready" ? "●" : ""}
            </button>
          </div>
          )}

          {daurs.map((d, di) => (
            <div key={d.id} className="mt-3">
              <p className="eyebrow">
                {d.name} · {d.title}
              </p>
              <ol>
                {d.songs.map((s) => {
                  const i = flat.findIndex((f) => f.item.key === s.id);
                  return (
                    <li key={s.id}>
                      <button
                        className={!extra && i === index ? "current" : ""}
                        onClick={() => {
                          if (di === daurIndex) {
                            setExtra(null);
                            setIndex(i);
                          } else goTo(i);
                        }}
                      >
                        <span className="dot" style={{ background: moods[s.mood].color }} />
                        <span>
                          {s.title}
                          <small>{s.poet}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}

          {(nazr || geetInvite) && (
            <button className="chip w-full mt-3" onClick={pooriMehfil}>
              Poori mehfil suniye →
            </button>
          )}

          {queue.length > 0 && (
            <div className="mt-4">
              <p className="eyebrow">Farmaish ki qataar · {queue.length}</p>
              <ol>
                {queue.map((q, i) => (
                  <li key={`${q.key}-${i}`} className="queue-row">
                    <span className="truncate">
                      {q.title}
                      <small>{q.singers}</small>
                    </span>
                    <button onClick={() => setQueue((all) => all.filter((_, j) => j !== i))} aria-label="Hataiye">
                      ✕
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 mt-4">
            <button className={`chip ${fiza.murmurOn ? "chip-on" : ""}`} onClick={fiza.toggleMurmur}>
              {fiza.murmurOn ? "Mehfil khamosh" : "Mehfil ki guftagu"}
            </button>
            <button className={`chip ${dim ? "chip-on" : ""}`} onClick={() => setDim((d) => !d)}>
              {dim ? "Roshni badhaiye" : "Roshni dheemi"}
            </button>
          </div>

          <div className="neend">
            <p className="eyebrow">☾ Neend ka waqt</p>
            {neend.mode === null ? (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {NEEND.map((n) => (
                  <button key={n.label} className="chip chip-sm" onClick={() => neend.choose(n.mode)}>
                    {n.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm mt-1.5 flex items-center gap-2 flex-wrap">
                <span className="gold">
                  {neend.mode === "song" ? "Is geet ke baad mehfil so jayegi" : `${fmt(neend.left)} mein mehfil dheere se so jayegi`}
                </span>
                <button className="chip chip-sm" onClick={() => neend.choose(null)}>
                  Rehne dijiye
                </button>
              </p>
            )}
          </div>
        </nav>
      </main>

      <Baithak onPlay={playNow} onWah={react} onCard={setPostcard} bayaaz={bayaaz} fiza={fiza} />

      <NazrBanaiye onToast={react} />

      <Khazana spotifyStatus={sp.status} spotifyError={sp.error} onPlay={playNow} onQueue={enqueue} currentKey={item.key} />

      <Daad />

      <footer className="footer">
        <p className="hand text-lg whitespace-pre-line" key={sherIndex}>
          <LafzText text={ashaar[sherIndex].roman} />
        </p>
        <p className="text-xs opacity-60">
          — {ashaar[sherIndex].poet}{" "}
          <button className="ml-2 gold" onClick={() => bayaaz.toggle(ashaar[sherIndex])} aria-label="Bayaaz mein likhiye">
            {bayaaz.has(ashaar[sherIndex]) ? "♥" : "♡"}
          </button>
          <button className="ml-3 underline underline-offset-2" onClick={() => setPostcard(ashaar[sherIndex])}>
            postcard
          </button>
          <button className="ml-3 underline underline-offset-2" onClick={() => setSherIndex((i) => (i + 1) % ashaar.length)}>
            agla sher
          </button>
        </p>
      </footer>

      <PaisleyBorder flip />

      {postcard && <Postcard sher={postcard} onClose={closePostcard} />}
    </div>
  );
}
