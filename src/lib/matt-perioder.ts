import type { Period } from "@/lib/types";

/** Hur ofta ett nyckeltal följs upp – styr vilka perioder som efterfrågas. */
export type MattFrekvens = "manad" | "kvartal" | "tertial" | "halvar" | "ar";

export const FREKVENS_LABEL: Record<MattFrekvens, string> = {
  manad: "Varje månad",
  kvartal: "Varje kvartal",
  tertial: "Varje tertial",
  halvar: "Halvårsvis",
  ar: "En gång om året",
};

/** Perioderna som ska rapporteras för ett nyckeltal med given frekvens. */
export function mattPerioder(frekvens: string | null | undefined): Period[] {
  switch (frekvens) {
    case "ar":
      return ["Bokslut"];
    case "halvar":
      return ["T2", "Bokslut"];
    default:
      return ["T1", "T2", "T3", "Bokslut"];
  }
}

export function mattHarPeriod(frekvens: string | null | undefined, period: Period): boolean {
  return mattPerioder(frekvens).includes(period);
}
