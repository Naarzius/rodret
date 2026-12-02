import { supabase } from "@/integrations/supabase/client";
import { laddaUppSystemdokument } from "@/lib/systemdokument";

export type StyrandeKrav = {
  id: string; dokument_id: string; nyckel: string | null; text: string; malvarde: string | null;
  malar: number | null; hallbarhetsomrade_id: string | null; kommentar: string | null; sortering: number;
  citat: string | null;
};
export type StyrandeFil = { id: string; nyckel: string; fil_path: string; filnamn: string; version: number; uppladdad_at: string };
export type StyrandeDokument = {
  id: string; namn: string; utgivare: string; typ: string | null; giltig_from: number | null; giltig_tom: number | null;
  beskrivning: string | null; sortering: number; utkast: boolean;
  systemdokument: StyrandeFil | null;
  krav: StyrandeKrav[];
};

const FIL = "id, nyckel, fil_path, filnamn, version, uppladdad_at";

export const styrandeDokumentQuery = {
  queryKey: ["styrande-dokument"],
  queryFn: async (): Promise<StyrandeDokument[]> => {
    const { data, error } = await supabase
      .from("styrande_dokument")
      .select(`id, namn, utgivare, typ, giltig_from, giltig_tom, beskrivning, sortering, utkast, systemdokument(${FIL}), krav:styrande_krav(*)`)
      .eq("aktiv", true)
      .order("sortering");
    if (error) throw error;
    const lista = (data ?? []) as unknown as StyrandeDokument[];
    // Visa alltid den senaste aktiva versionen, även om filen bytts under Administration → Dokument.
    const nycklar = [...new Set(lista.map((d) => d.systemdokument?.nyckel).filter((n): n is string => !!n))];
    const aktiva = new Map<string, StyrandeFil>();
    if (nycklar.length) {
      const { data: s } = await supabase.from("systemdokument").select(FIL).in("nyckel", nycklar).eq("aktiv", true);
      for (const f of (s ?? []) as StyrandeFil[]) aktiva.set(f.nyckel, f);
    }
    return lista.map((d) => ({
      ...d,
      systemdokument: d.systemdokument ? aktiva.get(d.systemdokument.nyckel) ?? d.systemdokument : null,
      krav: [...d.krav].sort((a, b) => a.sortering - b.sortering),
    }));
  },
};

/** Laddar upp en ny version av originalet. Tidigare versioner arkiveras, raderas aldrig.
 *  Den sparade texten töms så att Rodret aldrig svarar utifrån en gammal version. */
export async function bytStyrandeFil(d: StyrandeDokument, fil: File) {
  const nyckel = d.systemdokument?.nyckel ?? `styrande_${d.id}`;
  const ny = await laddaUppSystemdokument({ nyckel, titel: d.namn, beskrivning: `Styrande dokument: ${d.namn}`, fil });
  const { error } = await supabase.from("styrande_dokument").update({ systemdokument_id: ny.id, dokument_text: null }).eq("id", d.id);
  if (error) throw error;
}

export function giltighet(d: StyrandeDokument) {
  if (d.giltig_from && d.giltig_tom) return d.giltig_from === d.giltig_tom ? String(d.giltig_from) : `${d.giltig_from}-${d.giltig_tom}`;
  if (d.giltig_tom) return `till ${d.giltig_tom}`;
  if (d.giltig_from) return `från ${d.giltig_from}`;
  return null;
}
