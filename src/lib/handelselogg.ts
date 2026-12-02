import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loggDatumGranser, LOGG_SIDSTORLEK, type LoggFilter } from "./handelselogg-regler";

export type LoggRad = {
  id: string; tid: string; tabell: string; objekt_id: string; objekt_namn: string; handelse: string;
  actor_id: string | null; actor_namn: string | null; visa_som_id: string | null; visa_som_namn: string | null;
  enhet_id: string | null; enhet_namn: string | null; transaktion: string; kalla: string; falt: string[];
};
export type LoggDetalj = LoggRad & { fore: Record<string, unknown> | null; efter: Record<string, unknown> | null };
export function loggOptions(filter: LoggFilter) {
  return queryOptions({
    queryKey: ["handelselogg", filter],
    queryFn: async () => {
      let query = supabase.from("handelselogg")
        .select("id,tid,tabell,objekt_id,objekt_namn,handelse,actor_id,actor_namn,visa_som_id,visa_som_namn,enhet_id,enhet_namn,transaktion,kalla,falt", { count: "exact" })
        .order("tid", { ascending: false }).order("id", { ascending: false });
      // Search is escaped before use in PostgREST's filter grammar.
      const text = filter.sok.trim().replace(/[\\%_*,().\"']/g, " ").trim().slice(0, 200);
      if (text) query = query.or(`objekt_namn.ilike.%${text}%,actor_namn.ilike.%${text}%,enhet_namn.ilike.%${text}%,objekt_id.ilike.%${text}%`);
      if (filter.person) query = query.eq("actor_id", filter.person);
      if (filter.enhet) query = query.eq("enhet_id", filter.enhet);
      if (filter.typ) query = query.eq("tabell", filter.typ);
      if (filter.handelse) query = query.eq("handelse", filter.handelse);
      const dates = loggDatumGranser(filter.fran, filter.till);
      if (dates.fran) query = query.gte("tid", dates.fran);
      if (dates.till) query = query.lt("tid", dates.till);
      const start = filter.sida * LOGG_SIDSTORLEK;
      const { data, error, count } = await query.range(start, start + LOGG_SIDSTORLEK - 1);
      if (error) throw new Error("Händelserna kunde inte hämtas.");
      return { rows: (data ?? []) as LoggRad[], count: count ?? 0 };
    },
  });
}
export function loggDetaljOptions(id: string) {
  return queryOptions({ queryKey: ["handelselogg-detalj", id], queryFn: async () => {
    const { data, error } = await supabase.from("handelselogg").select("*").eq("id", id).single();
    if (error) throw new Error("Händelsen kunde inte hämtas.");
    return data as LoggDetalj;
  } });
}
export const loggFilterOptions = queryOptions({ queryKey: ["handelselogg-filter"], queryFn: async () => {
  const [people, units] = await Promise.all([
    supabase.from("profiles").select("id,namn,epost").order("namn"),
    supabase.from("organisationsenhet").select("id,namn").order("namn"),
  ]);
  if (people.error || units.error) throw new Error("Filtren kunde inte hämtas.");
  return { people: people.data ?? [], units: units.data ?? [] };
} });