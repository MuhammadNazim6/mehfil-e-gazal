"use client";

import { useEffect, useState } from "react";
import { Paisley } from "./Ornaments";

// The address praise is sent to. Set NEXT_PUBLIC_DAAD_EMAIL in .env.local and in Vercel.
const TO = process.env.NEXT_PUBLIC_DAAD_EMAIL ?? "";

/** A mailto: link with the visitor's note filled in. Opens their own mail app. */
export function daadLink(note = "", name = "") {
  const body = [note.trim() || "Mehfil pasand aayi!", "", name.trim() ? `— ${name.trim()}` : ""].join("\n").trim();
  return `mailto:${TO}?subject=${encodeURIComponent("Mehfil-e-Ghazal: Daad")}&body=${encodeURIComponent(body)}`;
}
export const daadEnabled = TO !== "";

/** Daad: praise for the mehfil, sent by email. */
function DaadCard() {
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  return (
    <div className="baithak-card">
      <p className="eyebrow">Daad</p>
      <h3 className="display text-2xl">Daad Dijiye</h3>
      <p className="text-sm opacity-70 mb-3">Mehfil pasand aayi? Do lafz likh bhejiye, ya koi geet jo yahan hona chahiye.</p>
      <div className="grid gap-2">
        <textarea
          className="daad-input"
          rows={3}
          placeholder="Wah! Bahut khoob… (ya koi farmaish)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1500}
        />
        <input className="daad-input" placeholder="Aapka naam (zaroori nahin)" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        <a className="btn-gold text-center" href={daadLink(note, name)}>
          ✉ Khat bhejiye
        </a>
        <small className="opacity-60">Aapka email app khulega, khat likha hua milega.</small>
      </div>
    </div>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Install the mehfil to the home screen, or explain how on iPhone. */
function GharLeJaiye() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [platform, setPlatform] = useState<"installed" | "ios" | "other">("other");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlatform(standalone ? "installed" : ios ? "ios" : "other");
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep it for our own button
      setPrompt(e as InstallEvent);
    };
    const onInstalled = () => setDone(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setDone(true);
    setPrompt(null);
  };

  return (
    <div className="baithak-card">
      <p className="eyebrow">App</p>
      <h3 className="display text-2xl">Mehfil Ghar le Jaiye</h3>
      <p className="text-sm opacity-70 mb-3">Phone ki home screen par rakhiye; poori screen par, ek app ki tarah khulegi.</p>
      {platform === "installed" || done ? (
        <p className="hand text-lg gold">Mehfil aapke ghar aa chuki hai. Khush aamdeed!</p>
      ) : prompt ? (
        <button className="btn-gold" onClick={install}>
          ⤓ Home screen par laaiye
        </button>
      ) : platform === "ios" ? (
        <ol className="install-steps">
          <li>
            Safari mein neeche <b>Share</b> (↑) dabaiye
          </li>
          <li>
            <b>Add to Home Screen</b> chuniye
          </li>
          <li>
            <b>Add</b> dabaiye
          </li>
        </ol>
      ) : (
        <ol className="install-steps">
          <li>Chrome ya Edge mein ⋮ menu kholiye</li>
          <li>
            <b>Install app</b> ya <b>Add to Home screen</b> chuniye
          </li>
        </ol>
      )}
    </div>
  );
}

export default function Daad() {
  return (
    <section className="baithak" id="daad">
      <div className="text-center mb-5">
        <p className="urdu text-2xl gold">داد</p>
        <h2 className="display text-3xl">Rukhsat se Pehle</h2>
        <div className="divider">
          <Paisley size={22} />
        </div>
      </div>
      <div className="baithak-grid">
        {daadEnabled && <DaadCard />}
        <GharLeJaiye />
      </div>
    </section>
  );
}
