"use client";

import type { useFiza } from "@/hooks/useFiza";

type Fiza = ReturnType<typeof useFiza>;

export default function FizaCard({ fiza }: { fiza: Fiza }) {
  const { settings, update } = fiza;
  return (
    <div className="baithak-card fiza">
      <p className="eyebrow">Fiza</p>
      <h3 className="display text-2xl">Mehfil ka Maahaul</h3>
      <p className="text-sm opacity-70">Sunne waalon ki guftagu, taaliyan aur purane record ki khar-khar.</p>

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
