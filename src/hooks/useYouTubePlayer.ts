"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Minimal types for the YouTube IFrame Player API.
type YTPlayer = {
  loadVideoById(id: string): void;
  cueVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(sec: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  setVolume(v: number): void;
};
declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: {
      Player: new (
        el: HTMLElement,
        o: {
          width?: string;
          height?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: (e: { data: number }) => void;
          };
        },
      ) => YTPlayer;
    };
  }
}

let apiPromise: Promise<void> | null = null;
const loadApi = () =>
  (apiPromise ??= new Promise<void>((resolve) => {
    if (window.YT?.Player) return resolve();
    window.onYouTubeIframeAPIReady = () => resolve();
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(s);
  }));

/** A YouTube player mounted into `host`, driven by the page's own controls. */
export function useYouTubePlayer(onEnded: () => void, onError: (videoId: string) => void) {
  const host = useRef<HTMLDivElement | null>(null);
  const attach = useCallback((el: HTMLDivElement | null) => {
    host.current = el;
  }, []);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef<Promise<void> | null>(null);
  const current = useRef<string>("");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ cur: 0, dur: 0 });
  const cbs = useRef({ onEnded, onError });
  useEffect(() => {
    cbs.current = { onEnded, onError };
  }, [onEnded, onError]);

  const ensure = useCallback(() => {
    ready.current ??= loadApi().then(
      () =>
        new Promise<void>((resolve) => {
          const el = document.createElement("div");
          host.current!.appendChild(el);
          // The player's methods only exist once it is ready, so keep it private until then.
          const created = new window.YT!.Player(el, {
            width: "100%",
            height: "100%",
            playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
            events: {
              onReady: () => {
                player.current = created;
                resolve();
              },
              onStateChange: (e) => {
                if (e.data === 1) setPlaying(true);
                if (e.data === 2 || e.data === 0) setPlaying(false);
                if (e.data === 0) cbs.current.onEnded();
              },
              onError: () => {
                setPlaying(false);
                cbs.current.onError(current.current);
              },
            },
          });
        }),
    );
    return ready.current;
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const p = player.current;
      if (p) setTime({ cur: p.getCurrentTime(), dur: p.getDuration() });
    }, 500);
    return () => clearInterval(t);
  }, [playing]);

  const load = useCallback(
    async (id: string, autoplay: boolean) => {
      await ensure();
      current.current = id;
      setTime({ cur: 0, dur: 0 });
      if (autoplay) player.current!.loadVideoById(id);
      else player.current!.cueVideoById(id);
    },
    [ensure],
  );

  const stop = useCallback(() => {
    player.current?.stopVideo();
    setPlaying(false);
  }, []);

  return {
    attach,
    playing,
    time,
    load,
    stop,
    play: () => player.current?.playVideo(),
    pause: () => player.current?.pauseVideo(),
    seek: (s: number) => player.current?.seekTo(s, true),
    /** 0..1 */
    setVolume: (v: number) => player.current?.setVolume(Math.round(v * 100)),
  };
}
