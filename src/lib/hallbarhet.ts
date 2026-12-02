import { supabase } from "@/integrations/supabase/client";

export type HallbarhetsOmrade = {
  id: string;
  spar: "klimat" | "social";
  nyckel: string;
  namn: string;
  malbild: string | null;
  mal_2045: string | null;
  beskrivning: string | null;
  sortering: number;
};

export type Datakalla = "kundenkat" | "fup" | "ekonomi" | "uthyrning" | "extern" | "manuell" | "saknas";
export type Mognad = "mats_idag" | "gar_att_mata" | "maste_byggas";
export type KpiNiva = "ledning" | "enhet" | "stod";

export type HallbarhetsKpi = {
  id: string; omrade_id: string; niva: KpiNiva; text: string; sortering: number;
  datakalla: Datakalla | null; kalla_detalj: string | null; mognad: Mognad;
  frekvens: string | null; agare: string | null; utgangsvarde: string | null;
  utgangsvarde_datum: string | null; benchmark: string | null; kommentar: string | null;
};

const KPI_KOLUMNER =
  "id, omrade_id, niva, text, sortering, datakalla, kalla_detalj, mognad, frekvens, agare, utgangsvarde, utgangsvarde_datum, benchmark, kommentar";

export async function fetchAllaKpi(): Promise<HallbarhetsKpi[]> {
  const { data, error } = await supabase.from("hallbarhets_kpi").select(KPI_KOLUMNER).order("sortering");
  if (error) throw error;
  return (data ?? []) as HallbarhetsKpi[];
}

export const allaKpiQuery = { queryKey: ["hallbarhets-kpi-alla"], queryFn: fetchAllaKpi };

export type Omradesprofil = {
  enhet_id: string;
  omradesnamn: string;
  utsatthet: string | null;
  energi_kwh_m2: number | null;
  klimatrisk: number | null;
  omflyttning_pct: number | null;
};

export async function fetchHallbarhetsomraden(): Promise<HallbarhetsOmrade[]> {
  const { data, error } = await supabase
    .from("hallbarhetsomrade")
    .select("id, spar, nyckel, namn, malbild, mal_2045, beskrivning, sortering")
    .eq("aktiv", true)
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as HallbarhetsOmrade[];
}

export async function fetchHallbarhetsKpi(omradeId: string): Promise<HallbarhetsKpi[]> {
  const { data, error } = await supabase
    .from("hallbarhets_kpi")
    .select(KPI_KOLUMNER)
    .eq("omrade_id", omradeId)
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as HallbarhetsKpi[];
}

export async function fetchOmradesprofil(enhetId: string): Promise<Omradesprofil | null> {
  const { data, error } = await supabase
    .from("enhet_omradesprofil")
    .select("enhet_id, omradesnamn, utsatthet, energi_kwh_m2, klimatrisk, omflyttning_pct")
    .eq("enhet_id", enhetId)
    .maybeSingle();
  if (error) throw error;
  return (data as Omradesprofil | null) ?? null;
}

export const hallbarhetQuery = { queryKey: ["hallbarhetsomrade"], queryFn: fetchHallbarhetsomraden };

/** Enkla regler: vilka hållbarhetsområden ligger nära enhetens läge. Högst tre. */
export function foreslagnaNycklar(p: Omradesprofil): string[] {
  const ut: string[] = [];
  if (p.utsatthet) ut.push("livsvillkor", "trygghet");
  if ((p.energi_kwh_m2 ?? 0) > 130) ut.push("energi");
  if ((p.klimatrisk ?? 0) > 40) ut.push("resiliens");
  if ((p.omflyttning_pct ?? 0) > 12) ut.push("boendemiljo");
  return ut.slice(0, 3);
}

/** Ett mål kan kopplas till högst ett klimatområde och ett socialt område, var och en med egen text. */
export type HallbarhetVal = { id: string; bidrag: string }[];

export function valFranKolumner(
  id1?: string | null, b1?: string | null, id2?: string | null, b2?: string | null,
): HallbarhetVal {
  const v: HallbarhetVal = [];
  if (id1) v.push({ id: id1, bidrag: b1 ?? "" });
  if (id2) v.push({ id: id2, bidrag: b2 ?? "" });
  return v;
}

export function valTillKolumner(v: HallbarhetVal) {
  const [a, b] = v;
  return {
    id1: a?.id ?? null,
    b1: a ? a.bidrag.trim() || null : null,
    id2: b?.id ?? null,
    b2: b ? b.bidrag.trim() || null : null,
  };
}

/** Välj ett område: ersätter ett tidigare val i samma spår (med tom text). */
export function valjOmrade(v: HallbarhetVal, o: HallbarhetsOmrade, omraden: HallbarhetsOmrade[]): HallbarhetVal {
  if (v.some((x) => x.id === o.id)) return v;
  const spar = (id: string) => omraden.find((x) => x.id === id)?.spar;
  return [...v.filter((x) => spar(x.id) !== o.spar), { id: o.id, bidrag: "" }];
}
