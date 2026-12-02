import { supabase } from "@/integrations/supabase/client";

export type IkArsavslut = {
  ar: number;
  analys_text: string | null;
  analys_skapad_at: string | null;
  analys_skapad_av: string | null;
  godkand_at: string | null;
  godkand_av: string | null;
  godkand_av_namn: string | null;
  godkand_kommentar: string | null;
  atgarder_overforda_at: string | null;
  atgarder_overforda_antal: number | null;
  created_at: string;
  updated_at: string;
};

export async function hamtaArsavslut(ar: number): Promise<IkArsavslut | null> {
  const { data, error } = await supabase
    .from("ik_arsavslut")
    .select("*")
    .eq("ar", ar)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as IkArsavslut | null;
}

async function upsert(ar: number, patch: Record<string, unknown>): Promise<IkArsavslut> {
  const { data, error } = await supabase
    .from("ik_arsavslut")
    .upsert({ ar, ...patch }, { onConflict: "ar" })
    .select("*")
    .single();
  if (error) throw error;
  return data as IkArsavslut;
}

export async function sparaAnalys(ar: number, text: string) {
  const { data: u } = await supabase.auth.getUser();
  return upsert(ar, {
    analys_text: text,
    analys_skapad_at: new Date().toISOString(),
    analys_skapad_av: u.user?.id ?? null,
  });
}

export async function godkannArsavslut(ar: number, kommentar: string) {
  const { data: u } = await supabase.auth.getUser();
  const uid = u.user?.id ?? null;
  let namn: string | null = null;
  if (uid) {
    const { data: p } = await supabase.from("profiles").select("namn").eq("id", uid).maybeSingle();
    namn = p?.namn ?? null;
  }
  return upsert(ar, {
    godkand_at: new Date().toISOString(),
    godkand_av: uid,
    godkand_av_namn: namn,
    godkand_kommentar: kommentar.trim() || null,
  });
}

export async function angraGodkannande(ar: number) {
  return upsert(ar, {
    godkand_at: null,
    godkand_av: null,
    godkand_av_namn: null,
    godkand_kommentar: null,
  });
}

export async function markeraAtgarderOverforda(ar: number, antal: number) {
  return upsert(ar, {
    atgarder_overforda_at: new Date().toISOString(),
    atgarder_overforda_antal: antal,
  });
}
