import { supabase } from "@/integrations/supabase/client";
import type { Period } from "@/lib/types";

export type ArkivRad = {
  id: string;
  ar: number;
  period: string;
  enhet_id: string | null;
  enhet_label: string;
  titel: string;
  format: "word" | "excel" | "pdf";
  file_path: string;
  file_size: number | null;
  skapad_av: string | null;
  skapad_av_namn: string | null;
  created_at: string;
};

export async function hamtaArkiv(): Promise<ArkivRad[]> {
  const { data, error } = await supabase
    .from("rapport_arkiv")
    .select("*")
    .order("ar", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ArkivRad[];
}

export async function sparaIArkivet(args: {
  blob: Blob;
  filnamn: string;
  ar: number;
  period: Period;
  enhetId: string | null;
  enhetLabel: string;
  titel: string;
  format: "word" | "excel" | "pdf";
}): Promise<ArkivRad> {
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) throw new Error("Ej inloggad");
  const userId = userData.user.id;

  const { data: profile } = await supabase
    .from("profiles")
    .select("namn")
    .eq("id", userId)
    .maybeSingle();

  const path = `${args.ar}/${args.period}/${crypto.randomUUID()}-${args.filnamn}`;
  const { error: upErr } = await supabase.storage
    .from("rapporter")
    .upload(path, args.blob, {
      contentType: args.blob.type || undefined,
      upsert: false,
    });
  if (upErr) throw upErr;

  const { data: row, error: insErr } = await supabase
    .from("rapport_arkiv")
    .insert({
      ar: args.ar,
      period: args.period,
      enhet_id: args.enhetId,
      enhet_label: args.enhetLabel,
      titel: args.titel,
      format: args.format,
      file_path: path,
      file_size: args.blob.size,
      skapad_av: userId,
      skapad_av_namn: profile?.namn ?? null,
    })
    .select()
    .single();

  if (insErr) {
    // städa upp filen om raden inte kunde sparas
    await supabase.storage.from("rapporter").remove([path]);
    throw insErr;
  }
  return row as ArkivRad;
}

export async function laddaNerArkiverad(rad: ArkivRad) {
  const { data, error } = await supabase.storage
    .from("rapporter")
    .createSignedUrl(rad.file_path, 60, { download: rad.file_path.split("/").pop() ?? "rapport" });
  if (error) throw error;
  const a = document.createElement("a");
  a.href = data.signedUrl;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function raderaArkiverad(rad: ArkivRad) {
  await supabase.storage.from("rapporter").remove([rad.file_path]);
  const { error } = await supabase.from("rapport_arkiv").delete().eq("id", rad.id);
  if (error) throw error;
}
