import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Hämtar hyresgästenkäten (Kundenkäten) ur Enkätkällan för
 * förvaltningsområdet som enheten hör till. Bara läsning. Tom sträng om enheten
 * inte hör till ett förvaltningsområde eller om Enkätkällan inte svarar.
 */
export async function hamtaOmradesunderlag(
  sb: SupabaseClient,
  vem: { malId?: string; enhetId?: string; enhetNamn?: string },
): Promise<string> {
  try {
    let enhetId = vem.enhetId || null;
    if (!enhetId && vem.malId) {
      const { data } = await sb.from("verksamhetsmal").select("enhet_id").eq("id", vem.malId).maybeSingle();
      enhetId = (data as { enhet_id: string | null } | null)?.enhet_id ?? null;
    }
    if (!enhetId && vem.enhetNamn?.trim()) {
      const { data } = await sb.from("organisationsenhet").select("id").eq("namn", vem.enhetNamn.trim()).limit(1);
      enhetId = (data?.[0] as { id: string } | undefined)?.id ?? null;
    }
    if (!enhetId) return "";

    const [{ data: enheter }, { data: profiler }] = await Promise.all([
      sb.from("organisationsenhet").select("id, parent_id"),
      sb.from("enhet_omradesprofil").select("enhet_id, omradesnamn"),
    ]);
    const forelder = new Map((enheter ?? []).map((e: { id: string; parent_id: string | null }) => [e.id, e.parent_id]));
    const profil = new Map((profiler ?? []).map((p: { enhet_id: string; omradesnamn: string }) => [p.enhet_id, p.omradesnamn]));
    let omrade: string | null = null;
    let cur: string | null = enhetId;
    for (let i = 0; cur && i < 10 && !omrade; i++) {
      omrade = profil.get(cur) ?? null;
      cur = forelder.get(cur) ?? null;
    }
    if (!omrade) return "";

    const bas = process.env["SURVEY_API_URL"];
    const nyckel = process.env["SURVEY_API_KEY"];
    if (!bas || !nyckel) return "";
    const hamta = async (verktyg: string) => {
      const url = `${bas.replace(/\/$/, "")}/api/public/rodret?verktyg=${verktyg}&omrade=${encodeURIComponent(omrade!)}`;
      const res = await fetch(url, { headers: { "x-rodret-nyckel": nyckel } });
      if (!res.ok) return null;
      return (await res.text()).slice(0, 25000);
    };
    // Områdesutvecklingsplanerna är inte färdigarbetade och tas därför inte med i feedbacken.
    const enkat = await hamta("kundroster");
    if (!enkat) return "";
    return `=== FÖRVALTNINGSOMRÅDE: ${omrade} (hämtat ur Enkätkällan) ===
HYRESGÄSTENKÄTEN (Kundenkäten):
${enkat ?? "(saknas)"}`;
  } catch {
    return "";
  }
}

export const OMRADES_REGLER = `HYRESGÄSTENKÄT
Hör enheten till ett förvaltningsområde får du också hyresgästenkätens resultat för området, hämtat ur Enkätkällan. Använd det när det är relevant för målet: peka på vad enkäten visar att hyresgästerna tycker. Citera eller återge bara det som faktiskt står i underlaget, hitta aldrig på siffror och säg att uppgifterna kommer från enkäten. Tvinga inte in den om målet inte berör området. Hänvisa aldrig till områdesutvecklingsplaner, de ingår inte i ditt underlag.`;
