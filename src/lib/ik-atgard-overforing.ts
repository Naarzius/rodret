import { supabase } from "@/integrations/supabase/client";
import { skapaEllerHamtaPlan, type Risk, type RiskAtgard } from "@/lib/internkontroll";

export type OverforingsKandidat = {
  atgard: RiskAtgard;
  riskTitel: string;
  enhetId: string;
};

/** Öppna åtgärder i ett år — kandidater att flytta med till nästa år. */
export async function hamtaOppnaAtgarder(ar: number): Promise<OverforingsKandidat[]> {
  const { data: planer, error: pErr } = await supabase
    .from("internkontrollplan")
    .select("id, enhet_id")
    .eq("ar", ar);
  if (pErr) throw pErr;
  if (!planer || planer.length === 0) return [];

  const { data: risker, error: rErr } = await supabase
    .from("risk")
    .select("*")
    .in("plan_id", planer.map((p) => p.id));
  if (rErr) throw rErr;
  const riskLista = (risker ?? []) as Risk[];
  if (riskLista.length === 0) return [];

  const { data: atg, error: aErr } = await supabase
    .from("risk_atgard")
    .select("*")
    .in("risk_id", riskLista.map((r) => r.id));
  if (aErr) throw aErr;

  const planEnhet = new Map(planer.map((p) => [p.id, p.enhet_id]));
  const riskById = new Map(riskLista.map((r) => [r.id, r]));

  return ((atg ?? []) as RiskAtgard[])
    .filter((a) => a.status !== "klar" && a.status !== "avbruten")
    .map((a) => {
      const r = riskById.get(a.risk_id)!;
      return { atgard: a, riskTitel: r.titel, enhetId: planEnhet.get(r.plan_id) ?? "" };
    })
    .sort((a, b) => a.atgard.prioritet - b.atgard.prioritet);
}

/**
 * Kopierar valda öppna åtgärder till nästa års plan. Risken återskapas i nästa
 * års plan om den inte redan finns där (matchas på enhet + risktitel).
 */
export async function overforAtgarder(
  franAr: number,
  atgardIds: string[],
): Promise<{ antal: number }> {
  if (atgardIds.length === 0) return { antal: 0 };
  const tillAr = franAr + 1;

  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;

  const { data: atg, error: aErr } = await supabase
    .from("risk_atgard")
    .select("*")
    .in("id", atgardIds);
  if (aErr) throw aErr;
  const atgarder = (atg ?? []) as RiskAtgard[];

  const { data: risker, error: rErr } = await supabase
    .from("risk")
    .select("*")
    .in("id", [...new Set(atgarder.map((a) => a.risk_id))]);
  if (rErr) throw rErr;
  const gamlaRisker = new Map(((risker ?? []) as Risk[]).map((r) => [r.id, r]));

  const { data: gamlaPlaner } = await supabase
    .from("internkontrollplan")
    .select("id, enhet_id")
    .in("id", [...new Set([...gamlaRisker.values()].map((r) => r.plan_id))]);
  const enhetForPlan = new Map((gamlaPlaner ?? []).map((p) => [p.id, p.enhet_id]));

  /* Nästa års risker per enhet, för matchning på titel */
  const nyRiskCache = new Map<string, string>(); // gammalRiskId -> nyRiskId
  let antal = 0;

  for (const a of atgarder) {
    const gammalRisk = gamlaRisker.get(a.risk_id);
    if (!gammalRisk) continue;
    const enhetId = enhetForPlan.get(gammalRisk.plan_id);
    if (!enhetId) continue;

    let nyRiskId = nyRiskCache.get(gammalRisk.id);
    if (!nyRiskId) {
      const nyPlan = await skapaEllerHamtaPlan(enhetId, tillAr);
      const { data: befintlig } = await supabase
        .from("risk")
        .select("id")
        .eq("plan_id", nyPlan.id)
        .or(`fran_risk_id.eq.${gammalRisk.id},titel.eq.${JSON.stringify(gammalRisk.titel)}`)
        .limit(1)
        .maybeSingle();
      if (befintlig) {
        nyRiskId = befintlig.id;
      } else {
        const { data: nyRisk, error: nrErr } = await supabase
          .from("risk")
          .insert({
            plan_id: nyPlan.id,
            titel: gammalRisk.titel,
            riskomrade: gammalRisk.riskomrade,
            delomrade: gammalRisk.delomrade,
            beskrivning: gammalRisk.beskrivning,
            orsak: gammalRisk.orsak,
            konsekvens_beskrivning: gammalRisk.konsekvens_beskrivning,
            sannolikhet: gammalRisk.sannolikhet,
            konsekvens: gammalRisk.konsekvens,
            agare: gammalRisk.agare,
            process_id: gammalRisk.process_id,
            till_ikp: gammalRisk.till_ikp,
            ikp_status: gammalRisk.ikp_status ?? (gammalRisk.till_ikp ? "i_planen" : "ej_foreslagen"),
            ikp_motivering: gammalRisk.ikp_motivering,
            status: "aktiv",
            skapad_av: uid,
          })
          .select("id")
          .single();
        if (nrErr) throw nrErr;
        nyRiskId = nyRisk.id;
      }
      nyRiskCache.set(gammalRisk.id, nyRiskId);
    }

    const { error: insErr } = await supabase.from("risk_atgard").insert({
      risk_id: nyRiskId,
      namn: a.namn,
      beskrivning: [a.beskrivning, `Överförd från ${franAr}.`].filter(Boolean).join("\n\n"),
      ansvarig: a.ansvarig,
      deadline: null,
      status: "planerad",
      ursprung: a.ursprung,
      prioritet: a.prioritet,
      skapad_av: uid,
    });
    if (insErr) throw insErr;
    antal++;
  }

  return { antal };
}
