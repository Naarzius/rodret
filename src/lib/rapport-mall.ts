import type { Period } from "@/lib/types";

export const RAPPORT_PERIODER: { value: Period; kort: string; lang: string }[] = [
  { value: "Budget", kort: "Planera verksamheten", lang: "Årets registrerade mål" },
  { value: "T1", kort: "Prognos T1", lang: "Prognosrapport T1" },
  { value: "T2", kort: "Prognos T2", lang: "Prognosrapport T2" },
  { value: "T3", kort: "Prognos T3", lang: "Prognosrapport T3" },
  { value: "Bokslut", kort: "Bokslut", lang: "Bokslutsrapport" },
];

export const periodInfo = (p: Period) =>
  RAPPORT_PERIODER.find((x) => x.value === p) ?? RAPPORT_PERIODER[1];

export const MALL_FARGER = {
  rubrik: "1A1A1A",
  brodtext: "2C2C2C",
  dampad: "6B6B6B",
  rod: "C8102E", // brand-red
  gron: "2F8F3E",
  gul: "B08600",
  linje: "D9D9D9",
} as const;

export function rapportFilnamn(period: Period, ar: number, enhet: string) {
  const info = periodInfo(period);
  const enhetSlug = enhet
    .replace(/[åä]/gi, "a")
    .replace(/[ö]/gi, "o")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/(^-|-$)/g, "");
  return `Rodret-${info.kort.replace(/\s+/g, "-")}-${ar}-${enhetSlug}`;
}

export function statusText(status: string): { text: string; color: string } {
  switch (status) {
    case "gron":
      return { text: "På väg mot mål", color: MALL_FARGER.gron };
    case "gul":
      return { text: "Osäkert läge", color: MALL_FARGER.gul };
    case "rod":
      return { text: "Riskerar", color: MALL_FARGER.rod };
    default:
      return { text: "Ej rapporterat", color: MALL_FARGER.dampad };
  }
}
