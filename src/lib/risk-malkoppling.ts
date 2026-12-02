import { supabase } from "@/integrations/supabase/client";

export async function fetchRiskMal(riskId: string) {
  const { data, error } = await supabase.from("risk_mal")
    .select("mal_id, verksamhetsmal(id, titel, enhet_id, ar)").eq("risk_id", riskId);
  if (error) throw error;
  return data ?? [];
}

export async function sparaRiskMal(riskId: string, malIds: string[]) {
  const { error } = await supabase.rpc("satt_risk_mal", { _risk_id: riskId, _mal_ids: malIds });
  if (error) throw error;
}

export async function fetchMalRisker(malId: string) {
  const { data, error } = await supabase.from("risk_mal")
    .select("risk(id, titel, ikp_status, status, internkontrollplan(enhet_id, ar))").eq("mal_id", malId);
  if (error) throw error;
  return (data ?? []).flatMap((row) => row.risk ? [row.risk] : []);
}