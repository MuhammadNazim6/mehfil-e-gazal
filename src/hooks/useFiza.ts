"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// "Fiza": the atmosphere of the mehfil, synthesised with Web Audio (no recordings):
//  - a tanpura drone with a chosen Sa, first-string tuning and tempo
//  - the murmur of an audience waiting, which falls silent when a song starts
//  - applause (taaliyan) for a "Wah!" and at the end of a song
//  - a gramophone needle-drop crackle when a song begins

export type FirstString = "pa" | "ma" | "ni";
export type FizaSettings = {
  sa: string; // note name, key of SA_NOTES
  first: FirstString;
  tempo: number; // seconds between plucks
  volume: number; // 0..1 tanpura level
  murmur: boolean;
  taaliyan: boolean;
  crackle: boolean;
};

export const SA_NOTES: Record<string, number> = {
  A: 110.0,
  "A#": 116.54,
  B: 123.47,
  C: 130.81,
  "C#": 138.59,
  D: 146.83,
  "D#": 155.56,
  E: 164.81,
  F: 174.61,
  "F#": 185.0,
  G: 196.0,
  "G#": 207.65,
};

// The first string sits below Sa: mandra Pa (3/4), mandra Ma (2/3) or mandra Ni (15/16).
const FIRST_RATIO: Record<FirstString, number> = { pa: 0.75, ma: 2 / 3, ni: 15 / 16 };
export const STRING_NAMES = (first: FirstString) => [first === "pa" ? "Pa" : first === "ma" ? "Ma" : "Ni", "Sa", "Sa", "Sa"];

const DEFAULTS: FizaSettings = { sa: "C#", first: "pa", tempo: 1.05, volume: 0.6, murmur: false, taaliyan: true, crackle: true };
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
  const [tanpuraOn, setTanpuraOn] = useState(false);
  const [plucked, setPlucked] = useState<{ string: number; at: number } | null>(null);

  const ctx = useRef<AudioContext | null>(null);
  const white = useRef<AudioBuffer | null>(null);
  const tanpuraBus = useRef<GainNode | null>(null);
  const murmurBus = useRef<GainNode | null>(null);
  const fxBus = useRef<GainNode | null>(null);
  const murmurNodes = useRef<{ stop: () => void } | null>(null);
  const scheduler = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextPluck = useRef({ time: 0, string: 0 });
  const live = useRef(settings);
  const songPlaying = useRef(false);

  useEffect(() => {
    live.current = settings;
  }, [settings]);

  // Load saved settings (tanpura and murmur always start off: audio needs a click).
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
    tanpuraBus.current = bus(0);
    murmurBus.current = bus(0);
    fxBus.current = bus(0.5);
    return c;
  }, []);

  // ---------------- Tanpura ----------------
  const pluck = (c: AudioContext, freq: number, when: number) => {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 7;
    filter.frequency.setValueAtTime(3600, when);
    filter.frequency.exponentialRampToValueAtTime(450, when + 3.8);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(0.28, when + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 4.8);
    // Detuned pair plus an octave for the buzzing "jawari" shimmer.
    for (const [mult, detune, type] of [
      [1, -4, "sawtooth"],
      [1, 5, "sawtooth"],
      [2, 2, "triangle"],
    ] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = freq * mult;
      o.detune.value = detune;
      o.connect(filter);
      o.start(when);
      o.stop(when + 5);
    }
    filter.connect(env).connect(tanpuraBus.current!);
  };

  const tanpuraLevel = () => live.current.volume * (songPlaying.current ? 0.025 : 0.09);

  const startTanpura = useCallback(() => {
    const c = audio();
    nextPluck.current = { time: c.currentTime + 0.1, string: 0 };
    tanpuraBus.current!.gain.setTargetAtTime(tanpuraLevel(), c.currentTime, 0.4);
    // Look-ahead scheduler, so tempo and tuning changes apply on the next pluck.
    scheduler.current = setInterval(() => {
      const s = live.current;
      const sa = SA_NOTES[s.sa] ?? SA_NOTES["C#"];
      const freqs = [sa * FIRST_RATIO[s.first], sa, sa, sa / 2];
      while (nextPluck.current.time < c.currentTime + 0.25) {
        const { time, string } = nextPluck.current;
        pluck(c, freqs[string], time);
        setTimeout(() => setPlucked({ string, at: Date.now() }), Math.max(0, (time - c.currentTime) * 1000));
        // A slightly longer breath after the last string completes the cycle.
        nextPluck.current = { time: time + s.tempo * (string === 3 ? 1.35 : 1), string: (string + 1) % 4 };
      }
    }, 80);
    setTanpuraOn(true);
  }, [audio]);

  const stopTanpura = useCallback(() => {
    if (scheduler.current) clearInterval(scheduler.current);
    scheduler.current = null;
    const c = ctx.current;
    if (c && tanpuraBus.current) tanpuraBus.current.gain.setTargetAtTime(0, c.currentTime, 0.4);
    setTanpuraOn(false);
  }, []);

  // Volume changes apply immediately.
  useEffect(() => {
    const c = ctx.current;
    if (c && tanpuraBus.current && tanpuraOn) tanpuraBus.current.gain.setTargetAtTime(tanpuraLevel(), c.currentTime, 0.3);
  }, [settings.volume, tanpuraOn]);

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

  /** Tell the fiza whether a song is playing: the drone sinks and the room falls quiet. */
  const setSongPlaying = useCallback((playing: boolean) => {
    songPlaying.current = playing;
    const c = ctx.current;
    if (!c) return;
    if (tanpuraBus.current && scheduler.current) tanpuraBus.current.gain.setTargetAtTime(tanpuraLevel(), c.currentTime, 0.8);
    if (murmurBus.current && murmurNodes.current) murmurBus.current.gain.setTargetAtTime(playing ? 0 : 0.35, c.currentTime, playing ? 0.6 : 2);
  }, []);

  useEffect(
    () => () => {
      if (scheduler.current) clearInterval(scheduler.current);
      murmurNodes.current?.stop();
      void ctx.current?.close();
    },
    [],
  );

  return {
    settings,
    update,
    tanpuraOn,
    toggleTanpura: () => (tanpuraOn ? stopTanpura() : startTanpura()),
    murmurOn: settings.murmur,
    toggleMurmur: () => {
      if (settings.murmur) stopMurmur();
      else startMurmur();
      update({ murmur: !settings.murmur });
    },
    plucked,
    clap,
    crackle,
    setSongPlaying,
  };
}
