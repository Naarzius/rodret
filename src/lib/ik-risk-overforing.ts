import { supabase } from "@/integrations/supabase/client";
import { skapaEllerHamtaPlan, type Risk } from "@/lib/internkontroll";

export type PlanriskKandidat = { risk: Risk; enhetId: string; redanMed: boolean };

/** Risker i årets fastställda plan (ikp_status i_planen) — tas med till nästa års lista. */
export async function hamtaPlanrisker(ar: number): Promise<PlanriskKandidat[]> {
  const { data: planer, error: pErr } = await supabase
    .from("internkontrollplan").select("id, enhet_id").eq("ar", ar);
  if (pErr) throw pErr;
  if (!planer?.length) return [];
  const { data: risker, error } = await supabase
    .from("risk").select("*").in("plan_id", planer.map((p) => p.id)).eq("ikp_status", "i_planen");
  if (error) throw error;
  const lista = (risker ?? []) as Risk[];
  if (!lista.length) return [];
  const { data: nya } = await supabase
    .from("risk").select("fran_risk_id").in("fran_risk_id", lista.map((r) => r.id));
  const med = new Set((nya ?? []).map((n) => n.fran_risk_id));
  const enhet = new Map(planer.map((p) => [p.id, p.enhet_id]));
  return lista.map((r) => ({ risk: r, enhetId: enhet.get(r.plan_id) ?? "", redanMed: med.has(r.id) }));
}

/** Kopierar risker till nästa års plan som nya, obeslutade risker. Hoppar över redan medtagna. */
export async function taMedPlanrisker(ar: number, riskIds: string[]): Promise<{ antal: number }> {
  const kandidater = (await hamtaPlanrisker(ar)).filter((k) => !k.redanMed && riskIds.includes(k.risk.id));
  const { data: u } = await supabase.auth.getUser();
  let antal = 0;
  for (const { risk: r, enhetId } of kandidater) {
    if (!enhetId) continue;
    const plan = await skapaEllerHamtaPlan(enhetId, ar + 1);
    const { error } = await supabase.from("risk").insert({
      plan_id: plan.id,
      fran_risk_id: r.id,
      titel: r.titel,
      riskomrade: r.riskomrade,
      delomrade: r.delomrade,
      beskrivning: r.beskrivning,
      orsak: r.orsak,
      konsekvens_beskrivning: r.konsekvens_beskrivning,
      sannolikhet: r.sannolikhet,
      konsekvens: r.konsekvens,
      bedomning_motivering: r.bedomning_motivering ?? null,
      agare: r.agare,
      hantering_enhet: r.hantering_enhet ?? null,
      process_id: r.process_id,
      status: "identifierad",
      skapad_av: u.user?.id ?? null,
    });
    if (error) throw error;
    antal++;
  }
  return { antal };
}
