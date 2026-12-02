import { supabase } from "@/integrations/supabase/client";

export type Systemdokument = {
  id: string;
  nyckel: string;
  titel: string;
  beskrivning: string | null;
  ar: number | null;
  filnamn: string;
  fil_path: string;
  mime: string | null;
  storlek: number | null;
  version: number;
  aktiv: boolean;
  arkiverad: boolean;
  uppladdad_av: string | null;
  uppladdad_at: string;
  created_at: string;
  updated_at: string;
};

export const BUCKET = "systemdokument";

/** Kända dokumentnycklar som verktyget själv använder */
export const DOKUMENT_NYCKLAR = {
  affarsplan: "affarsplan",
} as const;

export async function fetchSystemdokument(): Promise<Systemdokument[]> {
  const { data, error } = await supabase
    .from("systemdokument")
    .select("*")
    .order("nyckel")
    .order("version", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Systemdokument[];
}

/** Dokument som gäller för ett visst år: samma år, annars senaste tidigare/odaterade, annars aktivt. */
export async function fetchDokumentForAr(nyckel: string, ar: number): Promise<Systemdokument | null> {
  const { data, error } = await supabase
    .from("systemdokument")
    .select("*")
    .eq("nyckel", nyckel)
    .eq("arkiverad", false)
    .order("version", { ascending: false });
  if (error) throw error;
  const lista = (data ?? []) as Systemdokument[];
  const exakt = lista.find((d) => d.ar === ar);
  if (exakt) return exakt;
  const tidigare = lista
    .filter((d) => d.ar != null && d.ar < ar)
    .sort((a, b) => (b.ar ?? 0) - (a.ar ?? 0))[0];
  if (tidigare) return tidigare;
  const odaterad = lista.find((d) => d.ar == null);
  return odaterad ?? lista.find((d) => d.aktiv) ?? null;
}

export async function fetchAktivtDokument(nyckel: string): Promise<Systemdokument | null> {
  const { data, error } = await supabase
    .from("systemdokument")
    .select("*")
    .eq("nyckel", nyckel)
    .eq("aktiv", true)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as Systemdokument | null;
}

export async function skapaSignatarUrl(filPath: string, filnamn?: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(filPath, 60 * 60, filnamn ? { download: filnamn } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

export async function laddaUppSystemdokument(args: {
  nyckel: string;
  titel: string;
  beskrivning?: string;
  ar?: number | null;
  fil: File;
}): Promise<Systemdokument> {
  const { nyckel, titel, beskrivning, ar, fil } = args;
  const timestamp = Date.now();
  const rensatNamn = fil.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
  const filPath = `${nyckel}/${timestamp}-${rensatNamn}`;

  const upload = await supabase.storage
    .from(BUCKET)
    .upload(filPath, fil, { contentType: fil.type, upsert: false });
  if (upload.error) throw upload.error;

  // Avaktivera tidigare aktiv version (unikt-index tillåter bara en)
  await supabase
    .from("systemdokument")
    .update({ aktiv: false })
    .eq("nyckel", nyckel)
    .eq("aktiv", true);

  // Räkna nästa versionsnummer
  const { data: senaste } = await supabase
    .from("systemdokument")
    .select("version")
    .eq("nyckel", nyckel)
    .order("version", { ascending: false })
    .limit(1);
  const nastaVersion = (senaste?.[0]?.version ?? 0) + 1;

  const { data: user } = await supabase.auth.getUser();

  const insert = await supabase
    .from("systemdokument")
    .insert({
      nyckel,
      titel,
      beskrivning: beskrivning ?? null,
      ar: ar ?? null,
      filnamn: fil.name,
      fil_path: filPath,
      mime: fil.type || null,
      storlek: fil.size,
      version: nastaVersion,
      aktiv: true,
      uppladdad_av: user.user?.id ?? null,
    })
    .select("*")
    .single();
  if (insert.error) throw insert.error;
  return insert.data as Systemdokument;
}

export async function arkiveraSystemdokument(id: string): Promise<void> {
  const { error } = await supabase
    .from("systemdokument")
    .update({ aktiv: false, arkiverad: true })
    .eq("id", id);
  if (error) throw error;
}

export async function taBortSystemdokument(dok: Systemdokument): Promise<void> {
  await supabase.storage.from(BUCKET).remove([dok.fil_path]);
  const { error } = await supabase.from("systemdokument").delete().eq("id", dok.id);
  if (error) throw error;
}
