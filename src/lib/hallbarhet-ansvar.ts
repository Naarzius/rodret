import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AnsvarTyp = "huvud" | "medaktor";
export type AnsvarMal = { id: string; nr: number; namn: string; enheter: { enhet_id: string; typ: AnsvarTyp }[] };
export type Enhet = { id: string; namn: string; parent_id: string | null };

export const hallbarhetAnsvarQuery = queryOptions({
  queryKey: ["hallbarhet-ansvar"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("hallbarhet_ansvar")
      .select("id, nr, namn, enheter:hallbarhet_ansvar_enhet(enhet_id, typ)")
      .order("nr");
    if (error) throw error;
    return (data ?? []) as unknown as AnsvarMal[];
  },
});

export const enheterQuery = queryOptions({
  queryKey: ["enheter-trad"],
  queryFn: async () => {
    const { data, error } = await supabase.from("organisationsenhet").select("id, namn, parent_id").order("namn");
    if (error) throw error;
    return (data ?? []) as Enhet[];
  },
});

/** Enheten själv och alla överordnade enheter. Ansvar på en överordnad enhet gäller alla under den. */
function kedja(enhetId: string, enheter: Enhet[]): string[] {
  const ut: string[] = [];
  let id: string | null = enhetId;
  while (id && !ut.includes(id)) {
    ut.push(id);
    id = enheter.find((e) => e.id === id)?.parent_id ?? null;
  }
  return ut;
}

export function ansvarForEnhet(enhetId: string, mal: AnsvarMal[], enheter: Enhet[]) {
  const ids = kedja(enhetId, enheter);
  return mal
    .map((m) => {
      const traffar = m.enheter.filter((e) => ids.includes(e.enhet_id));
      if (!traffar.length) return null;
      const typ: AnsvarTyp = traffar.some((t) => t.typ === "huvud") ? "huvud" : "medaktor";
      return { ...m, typ };
    })
    .filter((x): x is AnsvarMal & { typ: AnsvarTyp } => !!x);
}
