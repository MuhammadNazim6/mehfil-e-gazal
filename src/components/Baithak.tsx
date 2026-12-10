"use client";

import { useState } from "react";
import { ashaar, moods, songs, type Mood, type Sher } from "@/data/mehfil";
import { fromSong, type StageItem } from "@/lib/stage";
import type { useFiza } from "@/hooks/useFiza";
import FizaCard from "./Fiza";
import LafzText from "./Lafz";
import { Cosmos, Dahlia } from "./Ornaments";

type Props = {
  onPlay: (item: StageItem) => void;
  onWah: (text: string) => void;
  onCard: (s: Sher) => void;
  bayaaz: { items: Sher[]; has: (s: Sher) => boolean; toggle: (s: Sher) => void };
  fiza: ReturnType<typeof useFiza>;
};

// Every two-line couplet we know: the collection plus those attached to songs.
const pool: Sher[] = [...ashaar, ...songs.flatMap((s) => (s.sher ? [s.sher] : []))]
  .filter((s) => s.roman.includes("\n"))
  .filter((s, i, all) => all.findIndex((x) => x.roman === s.roman) === i);

const randomOf = <T,>(a: T[]): T | undefined => a[Math.floor(Math.random() * a.length)];
const lines = (s: Sher) => s.roman.split("\n") as [string, string];
const shuffle = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(([, v]) => v);

type Round = { sher: Sher; options: string[]; picked: string | null };

function newRound(): Round {
  const sher = pool[Math.floor(Math.random() * pool.length)];
  const wrong = shuffle(pool.filter((s) => s !== sher)).slice(0, 2).map((s) => lines(s)[1]);
  return { sher, options: shuffle([lines(sher)[1], ...wrong]), picked: null };
}

/** Bait-bazi: complete the couplet. */
function SherMukammal({ onWah, onCard, bayaaz }: Pick<Props, "onWah" | "onCard" | "bayaaz">) {
  const [round, setRound] = useState<Round | null>(null);
  const [score, setScore] = useState({ right: 0, played: 0, streak: 0 });

  const answer = (opt: string) => {
    if (!round || round.picked) return;
    const correct = opt === lines(round.sher)[1];
    setRound({ ...round, picked: opt });
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), played: s.played + 1, streak: correct ? s.streak + 1 : 0 }));
    onWah(correct ? (score.streak >= 2 ? "Subhan Allah! ✦" : "Wah! Wah!") : "Afsos…");
  };

  return (
    <div className="baithak-card">
      <p className="eyebrow">Bait-bazi</p>
      <h3 className="display text-2xl">Sher Mukammal Kijiye</h3>
      <p className="text-sm opacity-70 mb-3">Pehla misra padhiye, doosra chuniye.</p>

      {!round ? (
        <button className="btn-gold" onClick={() => setRound(newRound())}>
          Khel shuru karein
        </button>
      ) : (
        <>
          <p className="hand text-xl gold mb-3">
            “<LafzText text={lines(round.sher)[0]} />”
          </p>
          <div className="grid gap-2">
            {round.options.map((o) => {
              const isRight = o === lines(round.sher)[1];
              const state = round.picked ? (isRight ? "right" : o === round.picked ? "wrong" : "dim") : "";
              return (
                <button key={o} className={`option ${state}`} onClick={() => answer(o)}>
                  {o}
                </button>
              );
            })}
          </div>
          {round.picked && (
            <div className="mt-3 text-sm">
              <p className="italic opacity-80">{round.sher.meaning}</p>
              <p className="opacity-60 mt-1">— {round.sher.poet}</p>
              <div className="flex gap-2 mt-3 flex-wrap">
                <button className="btn-gold !py-1.5 !px-4" onClick={() => setRound(newRound())}>
                  Agla sher
                </button>
                <button className="chip" onClick={() => bayaaz.toggle(round.sher)}>
                  {bayaaz.has(round.sher) ? "♥ Bayaaz mein hai" : "♡ Bayaaz mein likhiye"}
                </button>
                <button className="chip" onClick={() => onCard(round.sher)}>
                  ✉ Postcard
                </button>
              </div>
            </div>
          )}
          <p className="text-xs opacity-60 mt-3">
            {score.right}/{score.played} sahi · lagaataar {score.streak}
          </p>
        </>
      )}
    </div>
  );
}

/** Pick a mood, get a song. */
function DilKaHaal({ onPlay }: Pick<Props, "onPlay">) {
  const [last, setLast] = useState<string | null>(null);
  const play = (m: Mood) => {
    const options = songs.filter((s) => s.mood === m && s.youtubeId && s.id !== last);
    const s = randomOf(options);
    if (!s) return;
    setLast(s.id);
    onPlay(fromSong(s));
  };
  return (
    <div className="baithak-card">
      <p className="eyebrow">Farmaish</p>
      <h3 className="display text-2xl">Aaj Dil ka Haal?</h3>
      <p className="text-sm opacity-70 mb-3">Bataiye, mehfil wahi sunayegi.</p>
      <div className="grid gap-2">
        {(Object.keys(moods) as Mood[]).map((m) => (
          <button key={m} className="mood-btn" style={{ borderColor: moods[m].color }} onClick={() => play(m)}>
            <span className="dot" style={{ background: moods[m].color }} />
            <span className="flex-1 text-left">{moods[m].ask}</span>
            <span className="urdu text-sm opacity-80">{moods[m].urdu}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The saved couplets. */
function MeriBayaaz({ bayaaz, onCard }: Pick<Props, "bayaaz" | "onCard">) {
  return (
    <div className="baithak-card bayaaz">
      <p className="eyebrow !text-[#5a1220]">Bayaaz</p>
      <h3 className="display text-2xl">Meri Bayaaz</h3>
      {bayaaz.items.length === 0 ? (
        <p className="hand text-lg opacity-70 mt-2">Abhi khaali hai. Kisi sher par ♡ dabaiye, woh yahan likh diya jayega.</p>
      ) : (
        <ul className="mt-2 space-y-3 max-h-80 overflow-y-auto pr-1">
          {bayaaz.items.map((s) => (
            <li key={s.roman} className="bayaaz-item">
              <p className="hand whitespace-pre-line leading-snug">
                <LafzText text={s.roman} />
              </p>
              <div className="flex justify-between items-center text-xs mt-1">
                <span className="opacity-70">— {s.poet}</span>
                <span className="flex gap-3">
                  <button onClick={() => onCard(s)} className="opacity-60 hover:opacity-100">
                    postcard
                  </button>
                  <button onClick={() => bayaaz.toggle(s)} className="opacity-60 hover:opacity-100">
                    mitaaiye
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Cosmos size={34} className="bayaaz-flower" />
    </div>
  );
}

export default function Baithak(props: Props) {
  return (
    <section className="baithak" id="baithak">
      <div className="text-center mb-5">
        <p className="urdu text-2xl gold">بیٹھک</p>
        <h2 className="display text-3xl">Baithak</h2>
        <div className="divider">
          <Dahlia size={24} />
        </div>
      </div>
      <div className="baithak-grid">
        <DilKaHaal onPlay={props.onPlay} />
        <SherMukammal onWah={props.onWah} onCard={props.onCard} bayaaz={props.bayaaz} />
        <FizaCard fiza={props.fiza} />
        <MeriBayaaz bayaaz={props.bayaaz} onCard={props.onCard} />
      </div>
    </section>
  );
}
