import type { CSSProperties } from "react";

type P = { size?: number; className?: string; style?: CSSProperties };

// Round trig results so server and browser render identical attributes.
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Kalka / paisley motif with inner vine detail. */
export function Paisley({ size = 80, className, style, color = "#8a1c2b", accent = "#c9a14a" }: P & { color?: string; accent?: string }) {
  return (
    <svg viewBox="0 0 100 140" width={size} height={(size * 140) / 100} className={className} style={style} aria-hidden>
      <path
        d="M50 135 C10 120 5 70 30 45 C45 30 60 25 62 10 C75 25 95 55 90 90 C86 118 70 135 50 135 Z"
        fill={color}
        stroke={accent}
        strokeWidth="2.5"
      />
      <path
        d="M50 122 C22 110 20 75 38 57 C48 47 58 43 62 30 C72 45 82 66 79 90 C76 110 66 122 50 122 Z"
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <circle cx="55" cy="92" r="14" fill="none" stroke={accent} strokeWidth="2" />
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI) / 4;
        return <circle key={i} cx={r2(55 + Math.cos(a) * 9)} cy={r2(92 + Math.sin(a) * 9)} r="2.6" fill={accent} />;
      })}
      <circle cx="55" cy="92" r="4" fill="#f3e3c3" />
      <path d="M48 70 C52 60 60 55 62 42" stroke={accent} strokeWidth="1.8" fill="none" />
      <ellipse cx="57" cy="52" rx="4" ry="7" fill={accent} transform="rotate(30 57 52)" />
      <ellipse cx="47" cy="64" rx="3.5" ry="6" fill={accent} transform="rotate(-35 47 64)" />
    </svg>
  );
}

/** Cosmos: eight notched petals around a golden disc. */
export function Cosmos({ size = 60, className, style, color = "#e07aa6" }: P & { color?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={className} style={style} aria-hidden>
      {Array.from({ length: 8 }).map((_, i) => (
        <path
          key={i}
          d="M0 -6 C8 -18 10 -36 6 -44 L3 -40 L0 -45 L-3 -40 L-6 -44 C-10 -36 -8 -18 0 -6 Z"
          fill={color}
          opacity="0.92"
          transform={`rotate(${i * 45})`}
        />
      ))}
      <circle r="9" fill="#e9b52f" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i * Math.PI) / 6;
        return <circle key={i} cx={r2(Math.cos(a) * 6)} cy={r2(Math.sin(a) * 6)} r="1.4" fill="#9a5b12" />;
      })}
    </svg>
  );
}

/** Dahlia: layered rings of pointed petals. */
export function Dahlia({ size = 80, className, style, color = "#9e1b32", inner = "#d2455c" }: P & { color?: string; inner?: string }) {
  const ring = (n: number, len: number, w: number, fill: string, offset = 0) =>
    Array.from({ length: n }).map((_, i) => (
      <path
        key={`${len}-${i}`}
        d={`M0 0 C${w} ${-len * 0.4} ${w * 0.6} ${-len * 0.85} 0 ${-len} C${-w * 0.6} ${-len * 0.85} ${-w} ${-len * 0.4} 0 0 Z`}
        fill={fill}
        stroke="#5c0d1b"
        strokeWidth="0.6"
        transform={`rotate(${(360 / n) * i + offset})`}
      />
    ));
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={className} style={style} aria-hidden>
      {ring(16, 46, 9, color)}
      {ring(14, 34, 8, inner, 12)}
      {ring(10, 22, 6, "#ea7a8b", 5)}
      <circle r="6" fill="#f1c95a" />
    </svg>
  );
}

/** Genda (marigold): ruffled orange pompom. */
export function Marigold({ size = 50, className, style }: P) {
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={className} style={style} aria-hidden>
      {[44, 34, 24, 14].map((r, k) =>
        Array.from({ length: 18 }).map((_, i) => (
          <circle
            key={`${r}-${i}`}
            cx={r2(Math.cos((i * Math.PI) / 9 + k) * (r - 8))}
            cy={r2(Math.sin((i * Math.PI) / 9 + k) * (r - 8))}
            r={9 - k}
            fill={["#e2711d", "#f08c1a", "#f5a524", "#f9c74f"][k]}
          />
        )),
      )}
    </svg>
  );
}

/** Clay diya with a flickering flame. */
export function Diya({ size = 64, className, style }: P) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} aria-hidden>
      <defs>
        <radialGradient id="glow" cx="50%" cy="40%" r="50%">
          <stop offset="0%" stopColor="#ffd56b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ff9a1f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="clay" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#c0602a" />
          <stop offset="100%" stopColor="#6e2d10" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="38" r="30" fill="url(#glow)" className="diya-glow" />
      <path className="diya-flame" d="M50 20 C58 32 58 44 50 52 C42 44 42 32 50 20 Z" fill="#ffb627" />
      <path className="diya-flame" d="M50 30 C54 38 54 45 50 50 C46 45 46 38 50 30 Z" fill="#fff3b0" />
      <path d="M12 58 C20 82 80 82 88 58 C70 64 30 64 12 58 Z" fill="url(#clay)" />
      <path d="M12 58 C30 64 70 64 88 58 L94 52 C80 60 20 60 12 58 Z" fill="#8d3b14" />
      <path d="M26 70 Q50 78 74 70" stroke="#e8b04a" strokeWidth="1.5" fill="none" strokeDasharray="2 3" />
    </svg>
  );
}

/** A horizontal border of alternating paisleys and flowers. */
export function PaisleyBorder({ flip = false }: { flip?: boolean }) {
  return (
    <div className="paisley-border" style={{ transform: flip ? "scaleY(-1)" : undefined }} aria-hidden>
      {Array.from({ length: 14 }).map((_, i) =>
        i % 2 === 0 ? (
          <Paisley key={i} size={34} style={{ transform: `rotate(${i % 4 === 0 ? 90 : -90}deg)` }} />
        ) : (
          <Cosmos key={i} size={26} color={i % 4 === 1 ? "#e07aa6" : "#f3e3c3"} />
        ),
      )}
    </div>
  );
}

/**
 * Shamaa-e-mehfil: the candle of the gathering. `left` (0..1) is how much wax remains;
 * when `out` it stops burning and a thread of smoke rises instead.
 */
export function Shamaa({ left, out = false, className }: { left: number; out?: boolean; className?: string }) {
  const full = 92; // wax height when new
  const h = r2(Math.max(6, full * Math.min(1, Math.max(0, left))));
  const top = 138 - h;
  return (
    <svg viewBox="0 0 60 160" className={className} aria-hidden>
      <defs>
        <linearGradient id="wax" x1="0" x2="1">
          <stop offset="0%" stopColor="#e8d8b8" />
          <stop offset="45%" stopColor="#fff6e2" />
          <stop offset="100%" stopColor="#cdb88f" />
        </linearGradient>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd56b" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ff9a1f" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!out && <circle cx="30" cy={top - 12} r="26" fill="url(#halo)" className="shamaa-halo" />}
      {/* wax, with a drip or two */}
      <rect x="20" y={top} width="20" height={h} rx="3" fill="url(#wax)" style={{ transition: "y 1.5s, height 1.5s" }} />
      <path d={`M24 ${top + 1} q-2 8 0 14 q2 -6 1 -14z`} fill="#fff6e2" opacity="0.8" />
      <line x1="30" y1={top} x2="30" y2={top - 5} stroke="#2b1a12" strokeWidth="1.4" />
      {out ? (
        <path className="shamaa-smoke" d={`M30 ${top - 6} c-6 -10 6 -16 0 -26 c-5 -8 4 -14 1 -22`} stroke="#c9c0b0" strokeWidth="1.5" fill="none" />
      ) : (
        <g className="shamaa-flame" style={{ transformOrigin: `30px ${top - 4}px` }}>
          <path d={`M30 ${top - 26} C37 ${top - 15} 36 ${top - 6} 30 ${top - 3} C24 ${top - 6} 23 ${top - 15} 30 ${top - 26} Z`} fill="#ffb627" />
          <path d={`M30 ${top - 17} C33 ${top - 11} 33 ${top - 6} 30 ${top - 4} C27 ${top - 6} 27 ${top - 11} 30 ${top - 17} Z`} fill="#fff3b0" />
        </g>
      )}
      {/* brass stand */}
      <ellipse cx="30" cy="140" rx="20" ry="5" fill="#b8862f" />
      <path d="M22 142 L26 152 L34 152 L38 142 Z" fill="#9a6d22" />
      <ellipse cx="30" cy="154" rx="16" ry="4" fill="#c9a14a" />
    </svg>
  );
}
