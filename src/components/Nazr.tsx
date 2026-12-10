"use client";

import { useEffect, useMemo, useState } from "react";
import { songs, type Daur, type Song } from "@/data/mehfil";
import { Dahlia } from "./Ornaments";

// "Nazr": a mehfil made for someone. Everything lives in the link, so no server is needed:
//   /?for=Zainab&from=Nazim&note=...&songs=hothon-se,tumko-dekha

const MAX_SONGS = 8;
const playable = songs.filter((s) => s.youtubeId);

export type Nazr = { to: string; from: string; note: string; songs: Song[] };

const clean = (v: string | null, max: number) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Read a nazr (or a single shared song) from the page's query string. */
export function readLink(search: string): { nazr: Nazr | null; geet: Song | null } {
  const p = new URLSearchParams(search);
  const ids = (p.get("songs") ?? "").split(",").filter(Boolean);
  const picked = ids
    .map((id) => playable.find((s) => s.id === id))
    .filter((s): s is Song => !!s)
    .slice(0, MAX_SONGS);
  const nazr = picked.length ? { to: clean(p.get("for"), 40), from: clean(p.get("from"), 40), note: clean(p.get("note"), 240), songs: picked } : null;
  const geet = playable.find((s) => s.id === p.get("geet")) ?? null;
  return { nazr, geet };
}

/** The nazr as a one-set programme, with the host reading out the dedication. */
export function nazrDaur(n: Nazr): Daur {
  const kisne = n.from || "Kisi apne";
  const kiske = n.to ? `${n.to} ke` : "aapke";
  return {
    id: "nazr",
    name: "Nazr",
    title: n.to ? `${n.to} ke Liye` : "Aapke Liye",
    nizamat: [
      `${kisne} ne yeh mehfil ${kiske} naam sajaai hai.`,
      ...(n.note ? [`Unka paighaam: “${n.note}”`] : []),
      `${n.songs.length === 1 ? "Ek geet" : `${n.songs.length} geet`}, chun chun kar. Pesh hai pehla.`,
    ],
    songs: n.songs,
  };
}

export function nazrLink(origin: string, n: { to: string; from: string; note: string; ids: string[] }) {
  const p = new URLSearchParams();
  if (n.to.trim()) p.set("for", n.to.trim());
  if (n.from.trim()) p.set("from", n.from.trim());
  if (n.note.trim()) p.set("note", n.note.trim());
  p.set("songs", n.ids.join(","));
  return `${origin}/?${p.toString()}`;
}

/** The form that builds a nazr link. */
export default function NazrBanaiye({ onToast }: { onToast: (text: string) => void }) {
  const [to, setTo] = useState("");
  const [from, setFrom] = useState("");
  const [note, setNote] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(window.location.origin);
    setCanShare("share" in navigator);
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? playable.filter((x) => `${x.title} ${x.poet ?? ""} ${x.singers} ${x.source ?? ""}`.toLowerCase().includes(s)) : playable;
    return list.filter((x) => !ids.includes(x.id)).slice(0, 6);
  }, [q, ids]);

  const chosen = ids.map((id) => playable.find((s) => s.id === id)!);
  const link = ids.length ? nazrLink(origin, { to, from, note, ids }) : "";
  const message = `${to ? `${to}, ` : ""}aapke liye ek mehfil sajaai hai${from ? `, ${from} ki taraf se` : ""}:`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      onToast("Link copy ho gaya");
    } catch {
      onToast("Copy nahin ho saka");
    }
  };

  return (
    <section className="baithak" id="nazr">
      <div className="text-center mb-5">
        <p className="urdu text-2xl gold">نذر</p>
        <h2 className="display text-3xl">Kisi ke Naam Mehfil</h2>
        <p className="italic opacity-75">Geet chuniye, do lafz likhiye, aur ek link bhejiye. Unke liye parda aapke naam se uthega.</p>
        <div className="divider">
          <Dahlia size={24} />
        </div>
      </div>

      <div className="baithak-card nazr-card">
        <div className="grid gap-3">
          <label className="nazr-field">
            <span>Kiske liye?</span>
            <input className="daad-input" value={to} onChange={(e) => setTo(e.target.value)} maxLength={40} placeholder="Unka naam" />
          </label>
          <label className="nazr-field">
            <span>Aapka naam</span>
            <input className="daad-input" value={from} onChange={(e) => setFrom(e.target.value)} maxLength={40} placeholder="Aap kaun?" />
          </label>
          <label className="nazr-field">
            <span>
              Paighaam <small className="opacity-60">({240 - note.length})</small>
            </span>
            <textarea
              className="daad-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
              placeholder="Yeh ghazalein sun kar aapki yaad aayi…"
            />
          </label>
        </div>

        <div className="grid gap-2 content-start">
          <span className="nazr-label">
            Geet chuniye{" "}
            <small className="opacity-60">
              ({ids.length}/{MAX_SONGS})
            </small>
          </span>
          {chosen.length > 0 && (
            <ol className="nazr-chosen">
              {chosen.map((s, i) => (
                <li key={s.id}>
                  <span className="opacity-60 w-5">{i + 1}.</span>
                  <span className="flex-1 truncate">{s.title}</span>
                  <button onClick={() => setIds((all) => all.filter((x) => x !== s.id))} aria-label={`${s.title} hataiye`}>
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          )}
          {ids.length < MAX_SONGS && (
            <>
              <input className="daad-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dhoondhiye: Hothon se, Gulzar, Arth…" />
              <ul className="nazr-results">
                {results.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => setIds((all) => [...all, s.id])}>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate">{s.title}</span>
                        <small className="block truncate opacity-60">{s.poet ?? s.singers}</small>
                      </span>
                      <span className="gold">+</span>
                    </button>
                  </li>
                ))}
                {results.length === 0 && <li className="text-sm opacity-60 px-2">Kuch nahin mila.</li>}
              </ul>
            </>
          )}
        </div>

        <div className="nazr-send">
          {link ? (
            <>
              <p className="text-xs break-all opacity-60">{link}</p>
              <div className="flex flex-wrap gap-2">
                <a className="btn-gold" href={`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`} target="_blank" rel="noreferrer">
                  WhatsApp par bhejiye
                </a>
                <button className="chip" onClick={copy}>
                  Link copy kijiye
                </button>
                {canShare && (
                  <button className="chip" onClick={() => void navigator.share({ title: "Mehfil-e-Ghazal", text: message, url: link }).catch(() => {})}>
                    ↗ Bhejiye
                  </button>
                )}
                <a className="chip" href={link} target="_blank" rel="noreferrer">
                  Khud dekhiye ↗
                </a>
              </div>
            </>
          ) : (
            <p className="text-sm opacity-60">Kam se kam ek geet chuniye, link yahan banega.</p>
          )}
        </div>
      </div>
    </section>
  );
}
