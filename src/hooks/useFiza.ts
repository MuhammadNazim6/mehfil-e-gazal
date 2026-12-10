"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// "Fiza": the atmosphere of the mehfil, synthesised with Web Audio (no recordings):
//  - the murmur of an audience waiting, which falls silent when a song starts
//  - applause (taaliyan) for a "Wah!" and at the end of a song
//  - a gramophone needle-drop crackle when a song begins

export type FizaSettings = {
  murmur: boolean;
  taaliyan: boolean;
  crackle: boolean;
};

const DEFAULTS: FizaSettings = { murmur: false, taaliyan: true, crackle: true };
const KEY = "mehfil.fiza";

function noiseBuffer(c: AudioContext, seconds: number, brown = false) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

export function useFiza() {
  const [settings, setSettings] = useState<FizaSettings>(DEFAULTS);

  const ctx = useRef<AudioContext | null>(null);
  const white = useRef<AudioBuffer | null>(null);
  const murmurBus = useRef<GainNode | null>(null);
  const fxBus = useRef<GainNode | null>(null);
  const murmurNodes = useRef<{ stop: () => void } | null>(null);
  const live = useRef(settings);
  const songPlaying = useRef(false);

  useEffect(() => {
    live.current = settings;
  }, [settings]);

  // Load saved settings (the murmur always starts off: audio needs a click).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setSettings({ ...DEFAULTS, ...saved, murmur: false });
    } catch {
      /* ignore */
    }
  }, []);

  const update = useCallback((patch: Partial<FizaSettings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  /** Create the audio graph on first use (must happen inside a click). */
  const audio = useCallback(() => {
    if (ctx.current) {
      if (ctx.current.state === "suspended") void ctx.current.resume();
      return ctx.current;
    }
    const c = new AudioContext();
    const bus = (v: number) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(c.destination);
      return g;
    };
    ctx.current = c;
    white.current = noiseBuffer(c, 2);
    murmurBus.current = bus(0);
    fxBus.current = bus(0.5);
    return c;
  }, []);

  // ---------------- Audience murmur ----------------
  const startMurmur = useCallback(() => {
    const c = audio();
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 6, true);
    src.loop = true;
    // A few "voices": band-passed noise whose pitch and loudness wander like chatter.
    const voices = [320, 650, 1100, 2100].map((f) => {
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = 3;
      const g = c.createGain();
      g.gain.value = 0.2;
      src.connect(bp).connect(g).connect(murmurBus.current!);
      return { bp, g, base: f };
    });
    src.start();
    const wander = setInterval(() => {
      const t = c.currentTime;
      for (const v of voices) {
        v.bp.frequency.setTargetAtTime(v.base * (0.75 + Math.random() * 0.6), t, 0.12);
        v.g.gain.setTargetAtTime(0.05 + Math.random() * 0.35, t, 0.15);
      }
    }, 220);
    murmurBus.current!.gain.setTargetAtTime(songPlaying.current ? 0 : 0.35, c.currentTime, 1.2);
    murmurNodes.current = {
      stop: () => {
        clearInterval(wander);
        murmurBus.current!.gain.setTargetAtTime(0, c.currentTime, 0.8);
        setTimeout(() => src.stop(), 3000);
      },
    };
  }, [audio]);

  const stopMurmur = useCallback(() => {
    murmurNodes.current?.stop();
    murmurNodes.current = null;
  }, []);

  // ---------------- Effects ----------------
  /** Applause: many short noise bursts, swelling and fading. */
  const clap = useCallback(
    (seconds = 1.6, density = 14) => {
      if (!live.current.taaliyan) return;
      const c = audio();
      const start = c.currentTime + 0.05;
      const total = Math.floor(seconds * density * 1.6);
      for (let i = 0; i < total; i++) {
        const u = Math.random();
        const when = start + u * seconds;
        const swell = Math.sin(Math.PI * Math.min(1, u * 1.15)); // loud in the middle
        const src = c.createBufferSource();
        src.buffer = white.current;
        const bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 900 + Math.random() * 1800;
        bp.Q.value = 1.2;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.05 + 0.25 * swell * Math.random(), when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06 + Math.random() * 0.05);
        src.connect(bp).connect(g).connect(fxBus.current!);
        src.start(when, Math.random() * 1.5, 0.15);
      }
    },
    [audio],
  );

  /** Needle drop: a soft thump, then a second of crackle and hiss. */
  const crackle = useCallback(() => {
    if (!live.current.crackle || !ctx.current) return; // only once audio is already unlocked
    const c = ctx.current;
    const t = c.currentTime + 0.02;
    const thump = c.createOscillator();
    const tg = c.createGain();
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    tg.gain.setValueAtTime(0.25, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    thump.connect(tg).connect(fxBus.current!);
    thump.start(t);
    thump.stop(t + 0.2);
    const hiss = c.createBufferSource();
    hiss.buffer = white.current;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3000;
    const hg = c.createGain();
    hg.gain.setValueAtTime(0.02, t);
    hg.gain.linearRampToValueAtTime(0.0001, t + 2.2);
    hiss.connect(hp).connect(hg).connect(fxBus.current!);
    hiss.start(t, 0, 2.3);
    for (let i = 0; i < 26; i++) {
      const when = t + Math.random() * 2;
      const click = c.createBufferSource();
      click.buffer = white.current;
      const g = c.createGain();
      g.gain.setValueAtTime(0.05 + Math.random() * 0.2, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.004);
      click.connect(g).connect(fxBus.current!);
      click.start(when, Math.random(), 0.01);
    }
  }, []);

  /** Tell the fiza whether a song is playing: the room falls quiet, and talks again in the pauses. */
  const setSongPlaying = useCallback((playing: boolean) => {
    songPlaying.current = playing;
    const c = ctx.current;
    if (!c) return;
    if (murmurBus.current && murmurNodes.current) murmurBus.current.gain.setTargetAtTime(playing ? 0 : 0.35, c.currentTime, playing ? 0.6 : 2);
  }, []);

  useEffect(
    () => () => {
      murmurNodes.current?.stop();
      void ctx.current?.close();
    },
    [],
  );

  return {
    settings,
    update,
    murmurOn: settings.murmur,
    toggleMurmur: () => {
      if (settings.murmur) stopMurmur();
      else startMurmur();
      update({ murmur: !settings.murmur });
    },
    clap,
    crackle,
    setSongPlaying,
  };
}
