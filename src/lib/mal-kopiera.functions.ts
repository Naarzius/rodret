import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  franAr: z.number().int(),
  tillAr: z.number().int(),
  enhetId: z.string().uuid().optional(),
});

export type KopieraResultat = {
  kopieradeMal: number;
  kopieradeMatt: number;
  kopieradeAktiviteter: number;
  hoppadOver: number;
};

/**
 * Kopiera verksamhetsmål från ett år till ett annat.
 * - Nya mål skapas som "utkast" med aktuell användare som skapad_av.
 * - Uppföljningar, kommentarer och trafikljus kopieras INTE — bara struktur.
 * - Aktiviteter kopieras med status "ej_pabörjad" och deadline nollställs.
 * - Mål som redan finns för tillAr+enhet+titel hoppas över (idempotent).
 */
export const kopieraMalFranAr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { franAr, tillAr, enhetId } = data;

    // 1. Hämta mål från källåret (RLS filtrerar till användarens scope)
    let q = supabase
      .from("verksamhetsmal")
      .select("id, titel, beskrivning, enhet_id, affarsplansmal_id, agare, ar")
      .eq("ar", franAr);
    if (enhetId) q = q.eq("enhet_id", enhetId);
    const { data: kallmal, error: e1 } = await q;
    if (e1) throw new Error(`Kunde inte läsa mål: ${e1.message}`);
    if (!kallmal || kallmal.length === 0) {
      return { kopieradeMal: 0, kopieradeMatt: 0, kopieradeAktiviteter: 0, hoppadOver: 0 };
    }

    // 2. Redan befintliga mål för målåret (för dedup)
    const { data: befintliga, error: e2 } = await supabase
      .from("verksamhetsmal")
      .select("titel, enhet_id")
      .eq("ar", tillAr);
    if (e2) throw new Error(`Kunde inte läsa befintliga mål: ${e2.message}`);
    const dubblettKey = new Set(
      (befintliga ?? []).map((m) => `${m.enhet_id}::${m.titel.trim().toLowerCase()}`),
    );

    const resultat: KopieraResultat = {
      kopieradeMal: 0,
      kopieradeMatt: 0,
      kopieradeAktiviteter: 0,
      hoppadOver: 0,
    };

    for (const k of kallmal) {
      const key = `${k.enhet_id}::${k.titel.trim().toLowerCase()}`;
      if (dubblettKey.has(key)) {
        resultat.hoppadOver++;
        continue;
      }

      // 3. Skapa nytt mål
      const { data: nytt, error: e3 } = await supabase
        .from("verksamhetsmal")
        .insert({
          titel: k.titel,
          beskrivning: k.beskrivning,
          enhet_id: k.enhet_id,
          affarsplansmal_id: k.affarsplansmal_id,
          agare: k.agare,
          ar: tillAr,
          status: "utkast",
          skapad_av: userId,
        })
        .select("id")
        .single();
      if (e3 || !nytt) {
        // Ignorera enskilda fel (t.ex. saknad behörighet) — fortsätt
        resultat.hoppadOver++;
        continue;
      }
      resultat.kopieradeMal++;

      // 4. Kopiera mått
      const { data: gamlaMatt } = await supabase
        .from("matt")
        .select("namn, enhet_text, malvarde, sortering")
        .eq("mal_id", k.id);
      if (gamlaMatt && gamlaMatt.length > 0) {
        const nyaMatt = gamlaMatt.map((m) => ({ ...m, mal_id: nytt.id }));
        const { error: e4 } = await supabase.from("matt").insert(nyaMatt);
        if (!e4) resultat.kopieradeMatt += nyaMatt.length;
      }

      // 5. Kopiera aktiviteter (utan status/deadline)
      const { data: gamlaAkt } = await supabase
        .from("aktivitet")
        .select("titel, beskrivning, ansvarig")
        .eq("mal_id", k.id);
      if (gamlaAkt && gamlaAkt.length > 0) {
        const nyaAkt = gamlaAkt.map((a) => ({
          ...a,
          mal_id: nytt.id,
          status: "ej_pabörjad" as const,
          deadline: null,
        }));
        const { error: e5 } = await supabase.from("aktivitet").insert(nyaAkt);
        if (!e5) resultat.kopieradeAktiviteter += nyaAkt.length;
      }
    }

    return resultat;
  });
