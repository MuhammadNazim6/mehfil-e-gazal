"use client";

import { useEffect, useState } from "react";
import type { Sher } from "@/data/mehfil";
import { Cosmos, Dahlia, Marigold, Paisley } from "./Ornaments";

// A couplet postcard, drawn on a canvas with the page's own fonts and flowers,
// sized 1080x1350 (4:5) so it fits WhatsApp status and Instagram posts.

type Theme = "raat" | "kaagaz";
const W = 1080;
const H = 1350;

const THEMES: Record<Theme, { bg: [string, string]; text: string; accent: string; soft: string; line: string }> = {
  raat: { bg: ["#5a1220", "#1a0f14"], text: "#f3e3c3", accent: "#e6c987", soft: "rgba(243,227,195,0.7)", line: "#c9a14a" },
  kaagaz: { bg: ["#f7ead0", "#e3cb9b"], text: "#2b1a12", accent: "#5a1220", soft: "rgba(43,26,18,0.7)", line: "#8a1c2b" },
};

const fontVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "serif";

/** Draw an ornament component onto the canvas via an SVG image. */
async function ornament(el: React.ReactElement) {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const markup = renderToStaticMarkup(el).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await img.decode();
  return img;
}

/** Split text into lines that fit `max` pixels at the current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > max && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    if (line) out.push(line);
  }
  return out;
}

async function draw(sher: Sher, theme: Theme, withMeaning: boolean): Promise<HTMLCanvasElement> {
  const t = THEMES[theme];
  const hand = fontVar("--font-hand");
  const serif = fontVar("--font-serif");
  const display = fontVar("--font-display");
  const urdu = fontVar("--font-urdu");
  await Promise.all([
    document.fonts.load(`60px ${hand}`, "Wah"),
    document.fonts.load(`italic 40px ${serif}`, "Ghalib"),
    document.fonts.load(`40px ${display}`, "Mehfil"),
    sher.urdu ? document.fonts.load(`50px ${urdu}`, "محفل") : Promise.resolve([]),
  ]);

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // Background
  const g = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, H * 0.8);
  g.addColorStop(0, t.bg[0]);
  g.addColorStop(1, t.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (theme === "kaagaz") {
    ctx.strokeStyle = "rgba(120,80,40,0.13)";
    ctx.lineWidth = 2;
    for (let y = 120; y < H - 80; y += 56) {
      ctx.beginPath();
      ctx.moveTo(70, y);
      ctx.lineTo(W - 70, y);
      ctx.stroke();
    }
  }

  // Double border
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 58, W - 116, H - 116);

  // Flowers in the corners, a paisley on top
  try {
    const [dahlia, cosmos, marigold, paisley] = await Promise.all([
      ornament(<Dahlia size={190} />),
      ornament(<Cosmos size={160} color={theme === "raat" ? "#e07aa6" : "#c45a8a"} />),
      ornament(<Marigold size={100} />),
      ornament(<Paisley size={90} />),
    ]);
    ctx.drawImage(dahlia, 6, 6, 190, 190);
    ctx.drawImage(cosmos, W - 176, H - 176, 160, 160);
    ctx.drawImage(marigold, W - 140, 40, 100, 100);
    ctx.drawImage(marigold, 40, H - 140, 100, 100);
    ctx.drawImage(paisley, W / 2 - 45, 86, 90, 126);
  } catch {
    /* the card still works without ornaments */
  }

  // Measure the text block, shrinking until it fits.
  const maxW = 820;
  let size = 70;
  let roman: string[] = [];
  let urduLines: string[] = [];
  let meaning: string[] = [];
  const layout = () => {
    ctx.font = `${size}px ${hand}`;
    roman = wrap(ctx, sher.roman, maxW);
    ctx.font = `${Math.round(size * 0.78)}px ${urdu}`;
    urduLines = sher.urdu ? wrap(ctx, sher.urdu, maxW) : [];
    ctx.font = `italic ${Math.round(size * 0.48)}px ${serif}`;
    meaning = withMeaning ? wrap(ctx, sher.meaning, maxW - 60) : [];
    return (
      roman.length * size * 1.5 +
      urduLines.length * size * 0.78 * 2.1 +
      (urduLines.length ? 50 : 0) +
      size * 0.6 + 60 + // poet
      (meaning.length ? 40 + meaning.length * size * 0.48 * 1.45 : 0)
    );
  };
  let total = layout();
  while (total > 820 && size > 36) {
    size -= 3;
    total = layout();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = 250 + (860 - total) / 2;

  if (urduLines.length) {
    ctx.font = `${Math.round(size * 0.78)}px ${urdu}`;
    ctx.fillStyle = t.accent;
    ctx.direction = "rtl";
    for (const l of urduLines) {
      y += size * 0.78 * 1.05;
      ctx.fillText(l, W / 2, y);
      y += size * 0.78 * 1.05;
    }
    ctx.direction = "ltr";
    y += 25;
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, y);
    ctx.lineTo(W / 2 + 90, y);
    ctx.stroke();
    y += 25;
  }

  ctx.font = `${size}px ${hand}`;
  ctx.fillStyle = theme === "raat" ? t.accent : t.text;
  for (const l of roman) {
    y += size * 0.75;
    ctx.fillText(l, W / 2, y);
    y += size * 0.75;
  }

  y += size * 0.3 + 30;
  ctx.font = `italic ${Math.round(size * 0.6)}px ${serif}`;
  ctx.fillStyle = t.soft;
  ctx.fillText(`— ${sher.poet}`, W / 2, y);
  y += 30;

  if (meaning.length) {
    y += 40;
    ctx.font = `italic ${Math.round(size * 0.48)}px ${serif}`;
    for (const l of meaning) {
      ctx.fillText(l, W / 2, y);
      y += size * 0.48 * 1.45;
    }
  }

  // Footer
  ctx.fillStyle = t.line;
  ctx.font = `36px ${display}`;
  ctx.fillText("Mehfil-e-Ghazal", W / 2, H - 132);
  ctx.font = `26px ${serif}`;
  ctx.fillStyle = t.soft;
  ctx.fillText(location.host, W / 2, H - 92);

  return c;
}

const slug = (s: Sher) =>
  s.roman
    .split(/\s+/)
    .slice(0, 4)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z-]/g, "");

/** The postcard maker: preview, theme, download and share. */
export default function Postcard({ sher, onClose }: { sher: Sher; onClose: () => void }) {
  const [theme, setTheme] = useState<Theme>("raat");
  const [withMeaning, setWithMeaning] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    draw(sher, theme, withMeaning).then((c) =>
      c.toBlob((blob) => {
        if (!blob || cancelled) return;
        made = URL.createObjectURL(blob);
        setCard({ url: made, blob });
      }, "image/png"),
    );
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [sher, theme, withMeaning]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const file = card ? new File([card.blob], `mehfil-${slug(sher)}.png`, { type: "image/png" }) : null;
  const canShare = typeof navigator !== "undefined" && !!file && !!navigator.canShare?.({ files: [file] });

  return (
    <div className="nizamat-overlay" onClick={onClose}>
      <div className="postcard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3">
          <p className="eyebrow">Sher ka Postcard</p>
          <button className="opacity-70 hover:opacity-100 text-xl leading-none" onClick={onClose} aria-label="Band kijiye">
            ✕
          </button>
        </div>
        <div className="postcard-preview">
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob made in the browser */}
          {card ? <img src={card.url} alt={sher.roman} /> : <span className="hand opacity-70">Likha ja raha hai…</span>}</div>
        <div className="flex flex-wrap gap-2 items-center mt-3">
          <button className={`chip chip-sm ${theme === "raat" ? "chip-on" : ""}`} onClick={() => setTheme("raat")}>
            Raat
          </button>
          <button className={`chip chip-sm ${theme === "kaagaz" ? "chip-on" : ""}`} onClick={() => setTheme("kaagaz")}>
            Kaagaz
          </button>
          <label className="text-sm flex items-center gap-1.5 ml-1 cursor-pointer">
            <input type="checkbox" checked={withMeaning} onChange={(e) => setWithMeaning(e.target.checked)} style={{ accentColor: "var(--gold)" }} />
            Matlab bhi
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {card && file && (
            <a className="btn-gold text-center !px-3" href={card.url} download={file.name}>
              ⤓ Download
            </a>
          )}
          {canShare && (
            <button className="btn-gold !px-3" onClick={() => void navigator.share({ files: [file!], title: "Mehfil-e-Ghazal" }).catch(() => {})}>
              ↗ Bhejiye
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
