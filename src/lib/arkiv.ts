import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Period } from "@/lib/types";

/**
 * Årsarkivet — en läsbar ögonblicksbild av hur ett verksamhetsår såg ut.
 * All data ligger kvar i databasen; arkivet plockar bara ihop året till en vy.
 */

export type ArkivMal = {
  id: string;
  titel: string;
  status: string;
  enhet_id: string;
  enhet_namn: string;
  agare: string | null;
  affarsplansmal: string | null;
  malomrade: string | null;
  avslutad_at: string | null;
  avslutad_utfall: string | null;
};

export type ArkivEnhetInlamning = {
  enhet_id: string;
  enhet_namn: string;
  period: string;
  inskickad_at: string | null;
};

export type ArsVersion = {
  ar: number;
  mal: ArkivMal[];
  malPerStatus: Record<string, number>;
  uppfoljningarPerPeriod: Record<string, { totalt: number; klara: number }>;
  inlamningar: ArkivEnhetInlamning[];
  antalEnheterMedMal: number;
  ik: {
    planer: number;
    risker: number;
    kontrollmoment: number;
    utforanden: number;
    avvikelser: number;
    atgarderTotalt: number;
    atgarderKlara: number;
  };
};

export async function hamtaArsversion(ar: number): Promise<ArsVersion> {
  const [malRes, ufRes, euRes, orgRes, planRes] = await Promise.all([
    supabase
      .from("verksamhetsmal")
      .select(
        "id, titel, status, enhet_id, agare, avslutad_at, avslutad_utfall, affarsplansmal:affarsplansmal_id (titel, malomrade:malomrade_id (titel))",
      )
      .eq("ar", ar),
    supabase.from("uppfoljning").select("id, period, klarmarkerad_at, mal_id").eq("ar", ar),
    supabase.from("enhet_uppfoljning").select("enhet_id, period, inskickad_at").eq("ar", ar),
    supabase.from("organisationsenhet").select("id, namn"),
    supabase.from("internkontrollplan").select("id").eq("ar", ar),
  ]);

  for (const r of [malRes, ufRes, euRes, orgRes, planRes]) {
    if (r.error) throw r.error;
  }

  const orgNamn = new Map<string, string>(
    (orgRes.data ?? []).map((o) => [o.id as string, o.namn as string]),
  );

  const mal: ArkivMal[] = ((malRes.data ?? []) as unknown as Array<Record<string, unknown>>).map(
    (m) => {
      const apm = m['affarsplansmal'] as { titel?: string; malomrade?: { titel?: string } } | null;
      return {
        id: m['id'] as string,
        titel: m['titel'] as string,
        status: m['status'] as string,
        enhet_id: m['enhet_id'] as string,
        enhet_namn: orgNamn.get(m['enhet_id'] as string) ?? "Okänd enhet",
        agare: (m['agare'] as string | null) ?? null,
        affarsplansmal: apm?.titel ?? null,
        malomrade: apm?.malomrade?.titel ?? null,
        avslutad_at: (m['avslutad_at'] as string | null) ?? null,
        avslutad_utfall: (m['avslutad_utfall'] as string | null) ?? null,
      };
    },
  );

  const malPerStatus: Record<string, number> = {};
  for (const m of mal) malPerStatus[m.status] = (malPerStatus[m.status] ?? 0) + 1;

  const uppfoljningarPerPeriod: Record<string, { totalt: number; klara: number }> = {};
  for (const u of (ufRes.data ?? []) as Array<{ period: string; klarmarkerad_at: string | null }>) {
    const rad = (uppfoljningarPerPeriod[u.period] ??= { totalt: 0, klara: 0 });
    rad.totalt += 1;
    if (u.klarmarkerad_at) rad.klara += 1;
  }

  const inlamningar: ArkivEnhetInlamning[] = (
    (euRes.data ?? []) as Array<{ enhet_id: string; period: string; inskickad_at: string | null }>
  ).map((e) => ({
    enhet_id: e.enhet_id,
    enhet_namn: orgNamn.get(e.enhet_id) ?? "Okänd enhet",
    period: e.period,
    inskickad_at: e.inskickad_at,
  }));

  const planIds = ((planRes.data ?? []) as Array<{ id: string }>).map((p) => p.id);

  let risker: Array<{ id: string }> = [];
  if (planIds.length > 0) {
    const r = await supabase.from("risk").select("id").in("plan_id", planIds);
    if (r.error) throw r.error;
    risker = (r.data ?? []) as Array<{ id: string }>;
  }
  const riskIds = risker.map((r) => r.id);

  let km: Array<{ id: string }> = [];
  let atgarder: Array<{ status: string }> = [];
  if (riskIds.length > 0) {
    const [kmRes, atgRes] = await Promise.all([
      supabase.from("kontrollmoment").select("id").in("risk_id", riskIds),
      supabase.from("risk_atgard").select("status").in("risk_id", riskIds),
    ]);
    if (kmRes.error) throw kmRes.error;
    if (atgRes.error) throw atgRes.error;
    km = (kmRes.data ?? []) as Array<{ id: string }>;
    atgarder = (atgRes.data ?? []) as Array<{ status: string }>;
  }

  let utforanden: Array<{ avvikelse: boolean }> = [];
  if (km.length > 0) {
    const uRes = await supabase
      .from("kontrollutforande")
      .select("avvikelse")
      .in("kontrollmoment_id", km.map((k) => k.id));
    if (uRes.error) throw uRes.error;
    utforanden = (uRes.data ?? []) as Array<{ avvikelse: boolean }>;
  }

  return {
    ar,
    mal,
    malPerStatus,
    uppfoljningarPerPeriod,
    inlamningar,
    antalEnheterMedMal: new Set(mal.map((m) => m.enhet_id)).size,
    ik: {
      planer: planIds.length,
      risker: riskIds.length,
      kontrollmoment: km.length,
      utforanden: utforanden.length,
      avvikelser: utforanden.filter((u) => u.avvikelse).length,
      atgarderTotalt: atgarder.length,
      atgarderKlara: atgarder.filter((a) => a.status === "klar").length,
    },
  };
}

export function useArsversion(ar: number) {
  return useQuery({
    queryKey: ["arsversion", ar],
    queryFn: () => hamtaArsversion(ar),
    staleTime: 60_000,
  });
}

export const PERIOD_ORDNING: Period[] = ["Budget", "T1", "T2", "T3", "Bokslut"];
