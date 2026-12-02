import { supabase } from "@/integrations/supabase/client";

export type VardeNiva = "bolag" | "forvaltningsomrade" | "enhet";
export type VardeKalla = "kundenkat" | "fup" | "manuell";
export type Riktning = "hogre_battre" | "lagre_battre";

export type KpiVarde = {
  id: string;
  kpi_id: string;
  niva: VardeNiva;
  enhet_id: string | null;
  ar: number;
  period: string | null;
  period_slut: string | null;
  varde: number;
  benchmark: number | null;
  antal_svar: number | null;
  kalla: VardeKalla;
  kommentar: string | null;
  updated_at: string;
};

export type KpiMeta = {
  id: string;
  omrade_id: string;
  text: string;
  sortering: number;
  enkat_nyckel: string | null;
  enhet_for_varde: string | null;
  riktning: Riktning;
  niva: "ledning" | "enhet" | "stod";
  mognad: "mats_idag" | "gar_att_mata" | "maste_byggas";
  datakalla: string | null;
  kalla_detalj: string | null;
  frekvens: string | null;
  agare: string | null;
  kommentar: string | null;
};

export const VARDE_NIVA_ETIKETT: Record<VardeNiva, string> = {
  bolag: "Hela bolaget",
  forvaltningsomrade: "Förvaltningsområde",
  enhet: "Enhet",
};

export const VARDE_KALLA_ETIKETT: Record<VardeKalla, string> = {
  kundenkat: "Kundenkäten",
  fup: "Fastighetsutvecklingsplanen",
  manuell: "Manuellt inlagt",
};

export async function fetchKpiVarden(): Promise<KpiVarde[]> {
  const { data, error } = await supabase
    .from("hallbarhets_kpi_varde")
    .select("id, kpi_id, niva, enhet_id, ar, period, period_slut, varde, benchmark, antal_svar, kalla, kommentar, updated_at")
    .order("ar")
    .order("period", { nullsFirst: true });
  if (error) throw error;
  return (data ?? []).map((d) => ({ ...d, varde: Number(d.varde), benchmark: d.benchmark == null ? null : Number(d.benchmark) })) as KpiVarde[];
}

export async function fetchKpiMeta(): Promise<KpiMeta[]> {
  const { data, error } = await supabase
    .from("hallbarhets_kpi")
    .select("id, omrade_id, text, sortering, enkat_nyckel, enhet_for_varde, riktning, niva, mognad, datakalla, kalla_detalj, frekvens, agare, kommentar")
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as KpiMeta[];
}

export const kpiVardenQuery = { queryKey: ["hallbarhets-kpi-varden"], queryFn: fetchKpiVarden };
export const kpiMetaQuery = { queryKey: ["hallbarhets-kpi-meta"], queryFn: fetchKpiMeta };

/** Sorteringsnyckel för tidsordning: år, sedan period. */
export function tidsnyckel(v: Pick<KpiVarde, "ar" | "period">) {
  return `${v.ar}-${v.period ?? ""}`;
}

export function periodEtikett(v: Pick<KpiVarde, "ar" | "period">) {
  if (!v.period) return String(v.ar);
  return /^\d{4}$/.test(v.period) ? `${v.period.slice(2)}/${v.period.slice(0, 2)}` : v.period;
}

/** Värden för ett mått på vald nivå, i tidsordning. */
export function serie(varden: KpiVarde[], kpiId: string, niva: VardeNiva, enhetId: string | null): KpiVarde[] {
  return varden
    .filter((v) => v.kpi_id === kpiId && v.niva === niva && (niva === "bolag" || v.enhet_id === enhetId))
    .sort((a, b) => tidsnyckel(a).localeCompare(tidsnyckel(b)));
}

export type Trend = "battre" | "samre" | "oforandrad" | "okand";

export function trend(s: KpiVarde[], riktning: Riktning): { trend: Trend; diff: number | null } {
  if (s.length < 2) return { trend: "okand", diff: null };
  const diff = s[s.length - 1].varde - s[s.length - 2].varde;
  if (Math.abs(diff) < 0.05) return { trend: "oforandrad", diff };
  const upp = diff > 0;
  return { trend: upp === (riktning === "hogre_battre") ? "battre" : "samre", diff };
}

export function formateraVarde(v: number, enhet?: string | null) {
  const tal = v.toLocaleString("sv-SE", { maximumFractionDigits: 1 });
  if (enhet === "procent") return `${tal} %`;
  if (enhet === "kr") return `${tal} kr`;
  if (enhet === "st") return `${tal} st`;
  return tal;
}
