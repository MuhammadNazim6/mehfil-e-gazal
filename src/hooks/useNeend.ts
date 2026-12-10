"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Neend: a sleep timer. The music fades out over the last FADE seconds and then stops.
// "song" mode stops when the current song ends instead.

const FADE = 30;
export type NeendMode = null | "song" | 15 | 30 | 60;

export function useNeend({ fade, sleep }: { fade: (level: number) => void; sleep: () => void }) {
  const [mode, setMode] = useState<NeendMode>(null);
  const [left, setLeft] = useState(0); // seconds remaining, for the timed modes
  const until = useRef(0);
  const cbs = useRef({ fade, sleep });
  useEffect(() => {
    cbs.current = { fade, sleep };
  }, [fade, sleep]);

  const choose = useCallback((m: NeendMode) => {
    cbs.current.fade(1);
    setMode(m);
    if (typeof m === "number") {
      until.current = Date.now() + m * 60_000;
      setLeft(m * 60);
    }
  }, []);

  const finish = useCallback(() => {
    setMode(null);
    cbs.current.sleep();
    cbs.current.fade(1); // restore the volume for the next time someone presses play
  }, []);

  useEffect(() => {
    if (typeof mode !== "number") return;
    const t = setInterval(() => {
      const s = Math.max(0, (until.current - Date.now()) / 1000);
      setLeft(Math.ceil(s));
      if (s <= FADE) cbs.current.fade(s / FADE);
      if (s <= 0) finish();
    }, 1000);
    return () => clearInterval(t);
  }, [mode, finish]);

  return {
    mode,
    left,
    choose,
    /** Call when a song ends; returns true if the mehfil should go to sleep instead of playing on. */
    songEnded: () => {
      if (mode !== "song") return false;
      finish();
      return true;
    },
  };
}
