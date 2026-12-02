import type { Datakalla, KpiNiva, Mognad } from "@/lib/hallbarhet";

export const DATAKALLA_ETIKETT: Record<Datakalla, string> = {
  kundenkat: "Kundenkäten",
  fup: "Fastighetsutvecklingsplanen",
  ekonomi: "Ekonomisystemet",
  uthyrning: "Uthyrningssystemet",
  extern: "Extern källa",
  manuell: "Manuell insamling",
  saknas: "Ingen källa ännu",
};

export const MOGNAD_ETIKETT: Record<Mognad, string> = {
  mats_idag: "Finns",
  gar_att_mata: "Går att få fram",
  maste_byggas: "Saknas",
};

export const MOGNAD_ORDNING: Mognad[] = ["mats_idag", "gar_att_mata", "maste_byggas"];

/** Befintliga statusfärger: grön, gul och Organisationen-röd. */
export const MOGNAD_FARG: Record<Mognad, { text: string; bg: string; fyll: string; ram: string }> = {
  mats_idag: { text: "text-status-green", bg: "bg-status-green-bg", fyll: "bg-status-green", ram: "border-status-green/40" },
  gar_att_mata: { text: "text-status-yellow", bg: "bg-status-yellow-bg", fyll: "bg-status-yellow", ram: "border-status-yellow/40" },
  maste_byggas: { text: "text-brand-red", bg: "bg-brand-red-soft", fyll: "bg-brand-red", ram: "border-brand-red/40" },
};

export const NIVA_ETIKETT: Record<KpiNiva, string> = {
  ledning: "Ledning",
  enhet: "Enhet",
  stod: "Fördjupning",
};

/** Plockar ut första talet ur t.ex. "30,7 procent i Exempelområde F (2026-08)". */
export function talUrText(t: string | null | undefined): string | null {
  const m = t?.match(/-?\d+(?:[.,]\d+)?/);
  return m ? m[0].replace(",", ".") : null;
}

export function formatManad(d: string | null | undefined): string | null {
  if (!d) return null;
  return new Date(d).toLocaleDateString("sv-SE", { year: "numeric", month: "long" });
}
