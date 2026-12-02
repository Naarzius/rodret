import type { SupabaseClient } from "@supabase/supabase-js";

/** Hela originaltexten i alla aktiva styrande dokument där originalet finns i Rodret. */
export async function hamtaStyrandeUnderlag(sb: SupabaseClient): Promise<string> {
  const { data } = await sb
    .from("styrande_dokument")
    .select("namn, utgivare, typ, utkast, dokument_text")
    .eq("aktiv", true)
    .not("systemdokument_id", "is", null)
    .not("dokument_text", "is", null)
    .order("sortering");
  return (data ?? [])
    .map(
      (d: { namn: string; utgivare: string; typ: string | null; utkast: boolean; dokument_text: string | null }) =>
        `=== DOKUMENT: ${d.namn} (${d.typ ?? "dokument"}, ${d.utgivare}${d.utkast ? ", UTKAST" : ", beslutat"}) ===\n${d.dokument_text}`,
    )
    .join("\n\n");
}

export const STYRANDE_REGLER = `Organisationen:S STYRANDE DOKUMENT
Underlaget innehåller hela originaltexten i Organisationen:s styrande dokument (affärsplan, strategier, planer och riktlinjer). Förslagen ska ligga i linje med helheten i alla dokument tillsammans: vad som görs och hur det mäts ska stödja dokumenten och aldrig gå emot dem. Gör inga egna tolkningar av dokumenten och hitta aldrig på krav, siffror eller dokument. Använd dokumentens egna begrepp och mått när de passar målet. Tvinga inte in ett dokument som inte är relevant för målet.`;
