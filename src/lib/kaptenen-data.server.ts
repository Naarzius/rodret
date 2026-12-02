import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Fri sökning i Rodrets data för AI-stödet. Bara läsning, och allt går via
 * användarens egen inloggning så att behörigheterna i databasen gäller.
 */
export const DATAKARTA: Record<string, string> = {
  verksamhetsmal: "Enheternas verksamhetsmål. ar, enhet_id, status (utkast/inskickad/godkand/avvisad), titel, beskrivning, agare, affarsplansmal_id, hallbarhetsomrade_id/hallbarhetsomrade2_id + hallbarhet_bidrag/hallbarhet_bidrag2, avslutad_utfall.",
  aktivitet: "Aktiviteter under ett mål (mal_id). titel, status, deadline, ansvarig.",
  mal_uppgift: "Avbockningsbara uppgifter under mål/aktivitet. text, klar, deadline.",
  matt: "Nyckeltal/mått per mål (mal_id). namn, utgangsvarde, malvarde, riktning, frekvens, hallbarhets_kpi_id.",
  mattvarde: "Uppmätta värden för ett mått (matt_id) per ar och period.",
  uppfoljning: "Kommentar per mål och period (Budget=Planera verksamheten (mål & budget), T1, T2, T3, Bokslut). status, kommentar, klarmarkerad_at.",
  enhet_uppfoljning: "Enhetens samlade uppföljning per period. overgripande_kommentar, overgripande_ekonomi_kommentar, inskickad_at.",
  ekonomikommentar: "Ekonomikommentar per enhet och period.",
  mal_kommentar: "Dialog/granskningskommentarer på mål.",
  mal_historik: "Ändringshistorik för mål.",
  organisationsenhet: "Enheter. namn, chef, niva (1=bolag ... 4+=lokal), parent_id.",
  enhet_omradesprofil: "Områdesprofil per enhet: befolkning, lagenheter, medelinkomst_kr, utsatthet, omflyttning_pct, energi_kwh_m2, klimatrisk.",
  enhet_framtidsbild: "Enhetens framtidsbild per år.",
  malomrade: "Affärsplanens målområden per år.",
  affarsplansmal: "Affärsplanens affärsmål (malomrade_id), med indikatorer.",
  hallbarhetsomrade: "Hållbarhetsområden. namn, spar (klimat/socialt), malbild, mal_2045.",
  hallbarhets_kpi: "Hållbarhetsstrategins KPI:er. text, omrade_id, mognad, datakalla, benchmark, riktning, niva.",
  hallbarhets_kpi_varde: "Tidsserie av KPI-värden. kpi_id, niva (bolag/forvaltningsomrade/enhet), enhet_id, ar, period, varde, benchmark, antal_svar.",
  styrande_dokument: "Styrande dokument (strategier, policyer, åtaganden). namn, utgivare, typ, utkast, systemdokument_id (NULL = originalet finns INTE i Rodret, kraven är bara en sammanfattning), dokument_text (hela originaltexten när originalet finns; hämta bara för ett dokument i taget och citera ordagrant).",
  styrande_krav: "Konkreta krav i styrande dokument. dokument_id, text, hallbarhetsomrade_id, malar, malvarde, citat (ordagrant ur originalet; NULL = ej kontrollerat mot original).",
  internkontrollplan: "Internkontrollplaner per enhet och år, status.",
  risk: "Risker. titel, sannolikhet, konsekvens, riskomrade, status, till_ikp (beslutad i planen), ikp_status (ej_foreslagen/foreslagen/under_beredning/till_ledning/i_planen/pa_enheten), mal_id, process_id.",
  risk_atgard: "Åtgärder för risker. namn, status, deadline, prioritet.",
  kontrollmoment: "Kontrollmoment i internkontroll. namn, frekvens, status, nasta_deadline, risk_id.",
  kontrollutforande: "Genomförda kontroller. period, bedomning, avvikelse, avvikelsebeskrivning.",
  ik_arsavslut: "Internkontrollens årsavslut och analys.",
  process: "Processer.",
  planeringssession: "Målverkstäder per enhet: nulage_text, onskat_lage, slutar_vi_gora, hyresgast_analys.",
  planeringsforslag: "Målförslag från målverkstäder, med kvalitetsbedömning och beslut.",
  planeringsinspel: "Deltagarnas inspel i målverkstäder.",
  verksamhetsar: "Verksamhetsår och status (aktiv/stangd).",
  period_deadline: "Deadlines för perioder.",
  period_las: "Låsta perioder.",
  profiles: "Personer: namn, epost.",
  mal_ansvarig: "Ansvariga personer per mål.",
  enhet_behorighet: "Vem som har vilken roll på vilken enhet.",
};

const TABELLER = Object.keys(DATAKARTA) as [string, ...string[]];

function kortaText(v: unknown): unknown {
  if (typeof v === "string") return v.length > 700 ? v.slice(0, 700) + "…" : v;
  if (Array.isArray(v)) return v.map(kortaText);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, kortaText(x)]));
  }
  return v;
}

export function datakartaText() {
  return Object.entries(DATAKARTA)
    .map(([t, d]) => `- \`${t}\`: ${d}`)
    .join("\n");
}

export function skapaSokverktyg(supabase: SupabaseClient) {
  return {
    sok_i_rodret: tool({
      description:
        "Läser fritt ur Rodrets data (endast läsning, användarens behörighet gäller). Välj tabell, kolumner (får innehålla relationer som 'titel, enhet:organisationsenhet(namn)'), filter, sortering och gräns. Använd flera anrop och kombinera resultaten för att analysera.",
      inputSchema: z.object({
        tabell: z.enum(TABELLER),
        kolumner: z.string().nullable().describe("Kolumner att hämta, t.ex. 'id, titel, status'. Null = alla."),
        filter: z
          .array(
            z.object({
              kolumn: z.string(),
              operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "in", "ar_tom", "ar_inte_tom"]),
              varde: z.string().nullable().describe("För 'in': kommaseparerade värden. För 'ilike': använd % som jokertecken."),
            }),
          )
          .nullable(),
        sortera: z.string().nullable().describe("Kolumn att sortera på"),
        fallande: z.boolean().nullable(),
        grans: z.number().nullable().describe("Max antal rader, högst 300"),
        bara_antal: z.boolean().nullable().describe("True = returnera bara antal rader som matchar"),
      }),
      execute: async ({ tabell, kolumner, filter, sortera, fallande, grans, bara_antal }) => {
        const sel = (kolumner ?? "*").trim() || "*";
        if (!/^[\w\s,:.()!*-]+$/.test(sel)) return { fel: "Ogiltiga kolumner" };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let q: any = supabase
          .from(tabell)
          .select(sel, bara_antal ? { count: "exact", head: true } : { count: "exact" });
        for (const f of filter ?? []) {
          if (!/^[\w.]+$/.test(f.kolumn)) return { fel: `Ogiltig kolumn ${f.kolumn}` };
          const v = f.varde ?? "";
          if (f.operator === "ar_tom") q = q.is(f.kolumn, null);
          else if (f.operator === "ar_inte_tom") q = q.not(f.kolumn, "is", null);
          else if (f.operator === "in") q = q.in(f.kolumn, v.split(",").map((s) => s.trim()));
          else q = q[f.operator](f.kolumn, v);
        }
        if (sortera && /^[\w.]+$/.test(sortera)) q = q.order(sortera, { ascending: !fallande });
        if (!bara_antal) q = q.limit(Math.min(Math.max(grans ?? 100, 1), 300));
        const { data, error, count } = await q;
        if (error) return { fel: error.message };
        if (bara_antal) return { tabell, antal: count ?? 0 };
        return { tabell, antal_totalt: count, antal_visade: data?.length ?? 0, rader: kortaText(data) };
      },
    }),
  };
}

/** Läser kundenkät och områdesutvecklingsplan ur Enkätkällan. Bara läsning. */
export function skapaEnkätkällanverktyg(supabase: SupabaseClient) {
  return {
    las_fran_survey: tool({
      description:
        "Hämtar data direkt ur Enkätkällan (bara läsning) för ett förvaltningsområde: 'kundroster' = hyresgästenkätens alla frågor, resultat, branschsnitt och förändring; Områdesutvecklingsplaner är inte färdigarbetade och finns inte i underlaget. Områdesnamn finns i enhet_omradesprofil.omradesnamn. Anropa flera gånger för att jämföra områden.",
      inputSchema: z.object({
        verktyg: z.enum(["kundroster"]),
        omrade: z.string().describe("Förvaltningsområdets namn, t.ex. 'Exempelområde F'"),
      }),
      execute: async ({ verktyg, omrade }) => {
        const bas = process.env["SURVEY_API_URL"];
        const nyckel = process.env["SURVEY_API_KEY"];
        if (!bas || !nyckel) return { fel: "Kopplingen till Enkätkällan är inte på plats." };
        const { data: prof } = await supabase.from("enhet_omradesprofil").select("omradesnamn");
        const namn = (prof ?? []).map((p: { omradesnamn: string }) => p.omradesnamn);
        const traff = namn.find((n) => n.toLowerCase() === omrade.trim().toLowerCase()) ?? omrade.trim();
        try {
          const url = `${bas.replace(/\/$/, "")}/api/public/rodret?verktyg=${verktyg}&omrade=${encodeURIComponent(traff)}`;
          const res = await fetch(url, { headers: { "x-rodret-nyckel": nyckel } });
          if (!res.ok) return { fel: `Enkätkällan svarade ${res.status}`, kanda_omraden: namn };
          const json = await res.json();
          let text = JSON.stringify(json);
          if (text.length > 40000) text = text.slice(0, 40000) + "…(avkortat)";
          return { kalla: "Enkätkällan", verktyg, omrade: traff, data: text };
        } catch (e) {
          return { fel: e instanceof Error ? e.message : "Okänt fel", kanda_omraden: namn };
        }
      },
    }),
  };
}
