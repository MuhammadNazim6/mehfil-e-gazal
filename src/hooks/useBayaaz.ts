"use client";

import { useCallback, useEffect, useState } from "react";
import type { Sher } from "@/data/mehfil";

// "Bayaaz": a poet's personal notebook of favourite couplets, kept in this browser.
const KEY = "mehfil.bayaaz";

export function useBayaaz() {
  const [items, setItems] = useState<Sher[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {
      /* ignore a corrupt notebook */
    }
  }, []);

  const save = (next: Sher[]) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  };

  const has = useCallback((s: Sher) => items.some((i) => i.roman === s.roman), [items]);
  const toggle = useCallback(
    (s: Sher) => setItems((all) => save(all.some((i) => i.roman === s.roman) ? all.filter((i) => i.roman !== s.roman) : [s, ...all])),
    [],
  );

  return { items, has, toggle };
}
