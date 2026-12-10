"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, getAccessToken, isLoggedIn, logout as spLogout } from "@/lib/spotify";

// Minimal types for the Web Playback SDK.
type SdkState = {
  paused: boolean;
  position: number;
  duration: number;
  track_window: { current_track: { uri: string; name: string } | null };
};
type SdkPlayer = {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(ev: "ready" | "not_ready", cb: (d: { device_id: string }) => void): void;
  addListener(ev: "player_state_changed", cb: (s: SdkState | null) => void): void;
  addListener(ev: "initialization_error" | "authentication_error" | "account_error" | "playback_error", cb: (e: { message: string }) => void): void;
  togglePlay(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(ms: number): Promise<void>;
  getCurrentState(): Promise<SdkState | null>;
  activateElement(): Promise<void>;
};
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume: number }) => SdkPlayer };
  }
}

export type SpotifyStatus = "signed-out" | "connecting" | "ready" | "error";

export function useSpotifyPlayer(onEnded: () => void) {
  const [status, setStatus] = useState<SpotifyStatus>("signed-out");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState({ paused: true, position: 0, duration: 0, uri: "" });
  const player = useRef<SdkPlayer | null>(null);
  const deviceId = useRef<string | null>(null);
  const prev = useRef<SdkState | null>(null);
  const lastPlay = useRef(0);
  const endedRef = useRef(onEnded);
  useEffect(() => {
    endedRef.current = onEnded;
  }, [onEnded]);

  const connect = useCallback(() => {
    if (player.current) return;
    setStatus("connecting");
    const init = () => {
      const p = new window.Spotify!.Player({
        name: "Mehfil-e-Ghazal",
        volume: 0.8,
        getOAuthToken: (cb) => void getAccessToken().then((t) => t && cb(t)),
      });
      p.addListener("ready", ({ device_id }) => {
        deviceId.current = device_id;
        setStatus("ready");
      });
      p.addListener("not_ready", () => setStatus("connecting"));
      p.addListener("player_state_changed", (s) => {
        if (!s) return;
        const was = prev.current;
        // A finished track: it was playing, and now sits paused at 0.
        if (was && !was.paused && s.paused && s.position === 0 && Date.now() - lastPlay.current > 2500) endedRef.current();
        prev.current = s;
        setState({ paused: s.paused, position: s.position, duration: s.duration, uri: s.track_window.current_track?.uri ?? "" });
      });
      const fail = (e: { message: string }) => {
        setError(e.message);
        setStatus("error");
      };
      p.addListener("initialization_error", fail);
      p.addListener("authentication_error", fail);
      p.addListener("account_error", (e) => fail({ message: `${e.message} (Spotify Premium is required)` }));
      p.addListener("playback_error", (e) => setError(e.message));
      p.connect();
      player.current = p;
    };
    if (window.Spotify) init();
    else {
      window.onSpotifyWebPlaybackSDKReady = init;
      const s = document.createElement("script");
      s.src = "https://sdk.scdn.co/spotify-player.js";
      document.body.appendChild(s);
    }
  }, []);

  // Reconnect automatically when a token is already saved.
  useEffect(() => {
    if (isLoggedIn()) connect();
    return () => {
      player.current?.disconnect();
      player.current = null;
    };
  }, [connect]);

  // The SDK only reports state on change; poll position while playing.
  useEffect(() => {
    if (state.paused) return;
    const t = setInterval(() => setState((s) => ({ ...s, position: Math.min(s.position + 500, s.duration) })), 500);
    return () => clearInterval(t);
  }, [state.paused]);

  const playUri = useCallback(async (uri: string) => {
    if (!deviceId.current) return;
    await player.current?.activateElement();
    lastPlay.current = Date.now();
    const body = JSON.stringify({ uris: [uri] });
    try {
      await api(`/me/player/play?device_id=${deviceId.current}`, { method: "PUT", body });
    } catch {
      // The device sometimes needs to be made active first.
      await api(`/me/player`, { method: "PUT", body: JSON.stringify({ device_ids: [deviceId.current], play: false }) });
      await api(`/me/player/play?device_id=${deviceId.current}`, { method: "PUT", body });
    }
    setError(null);
  }, []);

  const logout = useCallback(() => {
    player.current?.disconnect();
    player.current = null;
    deviceId.current = null;
    spLogout();
    setStatus("signed-out");
  }, []);

  return {
    status,
    error,
    state,
    connect,
    logout,
    playUri,
    pause: () => player.current?.pause(),
    resume: () => player.current?.resume(),
    seek: (sec: number) => player.current?.seek(sec * 1000),
    activate: () => player.current?.activateElement(),
  };
}
