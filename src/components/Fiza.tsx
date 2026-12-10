"use client";

import { SA_NOTES, STRING_NAMES, type FirstString, type useFiza } from "@/hooks/useFiza";

type Fiza = ReturnType<typeof useFiza>;

const FIRST_HELP: Record<FirstString, string> = {
  pa: "Pa: most raags, and most ghazals",
  ma: "Ma: raags that drop Pa, like Malkauns",
  ni: "Ni: raags like Marwa and Puriya",
};

/** A tanpura drawn in SVG; each string shivers when it is plucked. */
function TanpuraArt({ fiza }: { fiza: Fiza }) {
  const xs = [52, 58, 64, 70];
  return (
    <svg viewBox="0 0 122 298" className="tanpura-art" aria-hidden>
      <defs>
        <radialGradient id="gourd" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#d9a35f" />
          <stop offset="60%" stopColor="#9a5a24" />
          <stop offset="100%" stopColor="#5e3210" />
        </radialGradient>
        <linearGradient id="neck" x1="0" x2="1">
          <stop offset="0%" stopColor="#5e3210" />
          <stop offset="50%" stopColor="#a8682e" />
          <stop offset="100%" stopColor="#5e3210" />
        </linearGradient>
      </defs>
      {/* neck and pegs */}
      <rect x="47" y="14" width="28" height="190" rx="6" fill="url(#neck)" />
      {[30, 52, 74, 96].map((y, i) => (
        <rect key={y} x={i % 2 ? 72 : 38} y={y} width="12" height="7" rx="3" fill="#3b1f0a" />
      ))}
      {/* gourd with inlay */}
      <ellipse cx="61" cy="242" rx="54" ry="52" fill="url(#gourd)" />
      <ellipse cx="61" cy="242" rx="40" ry="38" fill="none" stroke="#f3e3c3" strokeOpacity="0.35" strokeDasharray="2 4" />
      <path d="M46 228 q15 -14 30 0 q-15 14 -30 0z" fill="#f3e3c3" fillOpacity="0.25" />
      {/* bridge */}
      <rect x="44" y="262" width="34" height="6" rx="2" fill="#f3e3c3" />
      {/* strings */}
      {xs.map((x, i) => {
        const fresh = fiza.plucked?.string === i;
        return (
          <line
            key={`${i}-${fresh ? fiza.plucked!.at : "still"}`}
            x1={x}
            y1="18"
            x2={x}
            y2="264"
            className={fresh && fiza.tanpuraOn ? "taar twang" : "taar"}
            stroke={fresh && fiza.tanpuraOn ? "#ffe2a0" : "#e8dcc4"}
            strokeWidth={i === 3 ? 1.6 : 1.1}
          />
        );
      })}
    </svg>
  );
}

export default function FizaCard({ fiza }: { fiza: Fiza }) {
  const { settings, update } = fiza;
  return (
    <div className="baithak-card fiza">
      <p className="eyebrow">Fiza</p>
      <h3 className="display text-2xl">Tanpura aur Mehfil</h3>
      <p className="text-sm opacity-70 mb-3">Sur milaaiye, aur mehfil ka maahaul banaiye.</p>

      <div className="fiza-body">
        <div className="tanpura-col">
          <TanpuraArt fiza={fiza} />
          <div className="taar-names" aria-label="Taar">
            {STRING_NAMES(settings.first).map((n, i) => (
              <span key={i} className={`taar-name ${fiza.tanpuraOn && fiza.plucked?.string === i ? "on" : ""}`}>
                {n}
                {i === 3 ? "₁" : ""}
              </span>
            ))}
          </div>
        </div>

        <div className="fiza-controls">
          <button className={`btn-gold w-full ${fiza.tanpuraOn ? "" : "btn-ghost"}`} onClick={fiza.toggleTanpura}>
            {fiza.tanpuraOn ? "Tanpura rokiye" : "Tanpura chhediye"}
          </button>

          <label className="field">
            <span>Sa (sur)</span>
            <select value={settings.sa} onChange={(e) => update({ sa: e.target.value })}>
              {Object.keys(SA_NOTES).map((n) => (
                <option key={n} value={n}>
                  {n}
                  {n === "C#" ? " (mardana awaaz)" : n === "G#" ? " (zanana awaaz)" : ""}
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <span>Pehla taar</span>
            <div className="flex gap-1.5">
              {(["pa", "ma", "ni"] as FirstString[]).map((f) => (
                <button key={f} className={`chip chip-sm flex-1 ${settings.first === f ? "chip-on" : ""}`} onClick={() => update({ first: f })}>
                  {f === "pa" ? "Pa" : f === "ma" ? "Ma" : "Ni"}
                </button>
              ))}
            </div>
            <small className="opacity-60">{FIRST_HELP[settings.first]}</small>
          </div>

          <label className="field">
            <span>
              Laya <small className="opacity-60">({settings.tempo < 0.95 ? "tez" : settings.tempo > 1.4 ? "dheemi" : "madhya"})</small>
            </span>
            <input type="range" min={0.7} max={1.8} step={0.05} value={settings.tempo} onChange={(e) => update({ tempo: Number(e.target.value) })} />
          </label>

          <label className="field">
            <span>Awaaz</span>
            <input type="range" min={0.1} max={1} step={0.05} value={settings.volume} onChange={(e) => update({ volume: Number(e.target.value) })} />
          </label>
        </div>
      </div>

      <div className="fiza-toggles">
        <label>
          <input type="checkbox" checked={fiza.murmurOn} onChange={fiza.toggleMurmur} />
          <span>
            Mehfil ki guftagu <small>(intezaar karti mehfil, geet shuru hote hi khamosh)</small>
          </span>
        </label>
        <label>
          <input type="checkbox" checked={settings.taaliyan} onChange={(e) => update({ taaliyan: e.target.checked })} />
          <span>
            Taaliyan <small>(&ldquo;Wah&rdquo; par, aur har geet ke aakhir mein)</small>
          </span>
        </label>
        <label>
          <input type="checkbox" checked={settings.crackle} onChange={(e) => update({ crackle: e.target.checked })} />
          <span>
            Gramophone ki khar-khar <small>(geet shuru hone par sui girne ki awaaz)</small>
          </span>
        </label>
      </div>
    </div>
  );
}
