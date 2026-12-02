export type KontrollUtkast = {
  key: string;
  namn: string;
  beskrivning: string;
  metod: string;
  frekvens: "arsvis" | "lopande" | "manadsvis" | "kvartalsvis" | "halvar" | "engang";
  ansvarig: string | null;
};

export function nyttKontrollUtkast(): KontrollUtkast {
  return { key: crypto.randomUUID(), namn: "", beskrivning: "", metod: "", frekvens: "arsvis", ansvarig: null };
}

export function kontrollUtkastTillRad(k: KontrollUtkast) {
  return {
    namn: k.namn.trim(),
    beskrivning: k.beskrivning.trim() || null,
    metod: k.metod.trim() || null,
    frekvens: k.frekvens,
    ansvarig: k.ansvarig,
  };
}