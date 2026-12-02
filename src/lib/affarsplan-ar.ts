import { useSyncExternalStore } from "react";

// Delat valt år för Strateggruppens flikar, så att året följer med mellan flikarna.
const KEY = "rodret-affarsplan-ar";
let valt: number | null = null;
const lyssnare = new Set<() => void>();

function las(fallback: number): number {
  if (valt !== null) return valt;
  if (typeof window !== "undefined") {
    const s = Number(window.sessionStorage.getItem(KEY));
    if (s > 2000) {
      valt = s;
      return s;
    }
  }
  return fallback;
}

export function useAffarsplanAr(fallback: number): [number, (ar: number) => void] {
  const ar = useSyncExternalStore(
    (cb) => {
      lyssnare.add(cb);
      return () => lyssnare.delete(cb);
    },
    () => las(fallback),
    () => fallback,
  );
  const setAr = (n: number) => {
    valt = n;
    if (typeof window !== "undefined") window.sessionStorage.setItem(KEY, String(n));
    lyssnare.forEach((l) => l());
  };
  return [ar, setAr];
}
