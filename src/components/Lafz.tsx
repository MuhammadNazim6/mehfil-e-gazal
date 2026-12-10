"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { lafz, type Lafz } from "@/data/lughat";

type Open = { word: string; entry: Lafz; x: number; y: number; below: boolean };

/**
 * Couplet text in which the harder words are underlined; tapping one shows its
 * meaning in a small card. Line breaks in `text` are kept by the parent's CSS.
 */
export default function LafzText({ text }: { text: string }) {
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    const outside = (e: PointerEvent) => !(e.target as Element).closest?.(".lafz, .lafz-card") && close();
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  // Keep words (with their hyphenated izafat, like dil-e-naadaan) whole.
  const parts = text.split(/([A-Za-z]+(?:-[A-Za-z]+)*)/);

  return (
    <>
      {parts.map((p, i) => {
        const entry = i % 2 === 1 ? lafz(p) : undefined;
        if (!entry) return p;
        return (
          <button
            key={i}
            type="button"
            className={`lafz ${open?.word === p ? "on" : ""}`}
            onClick={(e) => {
              if (open?.word === p) return setOpen(null);
              const r = e.currentTarget.getBoundingClientRect();
              const below = r.top < 130;
              setOpen({ word: p, entry, x: r.left + r.width / 2, y: below ? r.bottom : r.top, below });
            }}
          >
            {p}
          </button>
        );
      })}
      {open &&
        createPortal(
        <span
          role="tooltip"
          className={`lafz-card ${open.below ? "below" : ""}`}
          style={{ left: `clamp(8px, calc(${open.x}px - 120px), calc(100vw - 248px))`, top: open.y }}
        >
          <span className="lafz-head">
            <b>{open.word}</b>
            {open.entry.u && <span className="urdu">{open.entry.u}</span>}
          </span>
          <span className="lafz-m">{open.entry.m}</span>
        </span>,
          document.body,
        )}
    </>
  );
}
