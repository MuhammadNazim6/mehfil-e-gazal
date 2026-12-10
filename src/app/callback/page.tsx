"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { handleCallback } from "@/lib/spotify";

export default function SpotifyCallback() {
  const [message, setMessage] = useState("Spotify se rishta jod rahe hain…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    const done = error || !code ? Promise.reject(new Error(`Spotify sign-in was cancelled or failed: ${error ?? "no code returned"}.`)) : handleCallback(code);
    done
      .then(() => window.location.replace("/#khazana"))
      .catch((e: Error) => setMessage(e.message));
  }, []);

  return (
    <main className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <p className="urdu text-3xl gold">محفلِ غزل</p>
        <p className="mt-4 italic">{message}</p>
        <Link href="/" className="mt-6 inline-block underline opacity-70">
          Mehfil mein wapas jaaiye
        </Link>
      </div>
    </main>
  );
}
