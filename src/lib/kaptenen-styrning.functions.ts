import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiJson } from "@/lib/ai-json.server";

export type StyrningsAnalys = {
  samlad_bild: string;
  starkast: { omrade: string; varfor: string }[];
  luckor: { krav: string; dokument: string; varfor_viktigt: string; fraga_till_er: string }[];
  observationer_per_enhet: { enhet: string; observation: string; kopplat_krav: string; fraga: string }[];
  fragor_till_ledningen: string[];
};

const SYSTEM = `Du hjälper organisationen att bedöma verksamhetsmål mot dess egna styrande dokument i underlaget. Anta inte externa åtaganden eller krav som inte finns i underlaget.

Regler som inte får brytas:
- Bygg ENDAST på underlaget. Hitta inte på krav, mål eller siffror.
- När originalet_finns_i_rodret är false är kraven bara en sammanfattning som inte kontrollerats mot originalet. Säg det när du lyfter sådana krav. När ar_utkast är true, säg att dokumentet är ett utkast.
- Formulera dig som observationer och frågor, aldrig som direktiv. Du vet inte vilka resurser en enhet har, eller vad de gör utanför Rodret. Skriv 'det finns inget mål som bidrar till X, är det ett medvetet val?' i stället för 'enheten ska göra X'.
- Påstå aldrig att ett verksamhetsmål orsakar en förändring i ett mått. Sambandet går inte att räkna ut.
- Att ett krav saknar mål är inte automatiskt ett fel. Det kan ägas av en annan del av bolaget eller ligga utanför årets prioritering.
- Räkna inte fram någon procentsats för måluppfyllelse.
- Svenska, inga långa tankstreck, du-tilltal.

Fältet observationer_per_enhet är viktigast: konkreta observationer per enhet med siffror ur underlaget, alltid följda av en fråga, aldrig en order.`;

const str = { type: "string" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["samlad_bild", "starkast", "luckor", "observationer_per_enhet", "fragor_till_ledningen"],
  properties: {
    samlad_bild: str,
    starkast: { type: "array", items: { type: "object", additionalProperties: false, required: ["omrade", "varfor"], properties: { omrade: str, varfor: str } } },
    luckor: { type: "array", items: { type: "object", additionalProperties: false, required: ["krav", "dokument", "varfor_viktigt", "fraga_till_er"], properties: { krav: str, dokument: str, varfor_viktigt: str, fraga_till_er: str } } },
    observationer_per_enhet: { type: "array", items: { type: "object", additionalProperties: false, required: ["enhet", "observation", "kopplat_krav", "fraga"], properties: { enhet: str, observation: str, kopplat_krav: str, fraga: str } } },
    fragor_till_ledningen: { type: "array", items: str },
  },
};

export const analyseraStyrning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ar: z.number().int(), enhet_id: z.string().uuid().nullable().optional() }).parse(d))
  .handler(async ({ data, context }): Promise<StyrningsAnalys> => {
    const sb = context.supabase;
    const [dok, krav, omr, enh, mal, kpi, varden, profil] = await Promise.all([
      sb.from("styrande_dokument").select("id, namn, utgivare, typ, giltig_from, giltig_tom, utkast, systemdokument_id").eq("aktiv", true).order("sortering"),
      sb.from("styrande_krav").select("dokument_id, nyckel, text, malvarde, malar, hallbarhetsomrade_id, citat").order("sortering"),
      sb.from("hallbarhetsomrade").select("id, namn, spar, malbild, mal_2045").eq("aktiv", true).order("sortering"),
      sb.from("organisationsenhet").select("id, namn, parent_id"),
      sb.from("verksamhetsmal").select("titel, beskrivning, enhet_id, hallbarhetsomrade_id, hallbarhet_bidrag, hallbarhetsomrade2_id, hallbarhet_bidrag2").eq("ar", data.ar).limit(1000),
      sb.from("hallbarhets_kpi").select("id, text, riktning, enhet_for_varde"),
      sb.from("hallbarhets_kpi_varde").select("kpi_id, niva, enhet_id, ar, period, varde, benchmark").order("ar").limit(3000),
      sb.from("enhet_omradesprofil").select("enhet_id, omradesnamn, utsatthet, energi_kwh_m2, klimatrisk, omflyttning_pct"),
    ]);
    for (const r of [dok, krav, omr, enh, mal]) if (r.error) throw new Error(r.error.message);

    const enheter = enh.data ?? [];
    const namn = new Map(enheter.map((e) => [e.id, e.namn]));
    const omrNamn = new Map((omr.data ?? []).map((o) => [o.id, o.namn]));
    let tillaten: Set<string> | null = null;
    if (data.enhet_id) {
      tillaten = new Set([data.enhet_id]);
      let vaxte = true;
      while (vaxte) {
        vaxte = false;
        for (const e of enheter) if (e.parent_id && tillaten.has(e.parent_id) && !tillaten.has(e.id)) { tillaten.add(e.id); vaxte = true; }
      }
    }
    const malen = (mal.data ?? []).filter((m) => !tillaten || tillaten.has(m.enhet_id));

    const kpiNamn = new Map((kpi.data ?? []).map((k) => [k.id, k]));
    const senaste = new Map<string, { forra?: number; varde: number; ar: number; benchmark: number | null; niva: string; enhet: string | null; kpi_id: string }>();
    for (const v of varden.data ?? []) {
      if (tillaten && v.enhet_id && !tillaten.has(v.enhet_id)) continue;
      const k = `${v.kpi_id}|${v.niva}|${v.enhet_id ?? ""}`;
      const f = senaste.get(k);
      senaste.set(k, { forra: f?.varde, varde: Number(v.varde), ar: v.ar, benchmark: v.benchmark, niva: v.niva, enhet: v.enhet_id, kpi_id: v.kpi_id });
    }

    const underlag = {
      ar: data.ar,
      omfattning: data.enhet_id ? `Enheten ${namn.get(data.enhet_id)} med underenheter` : "Hela organisationen",
      hallbarhetsomraden: (omr.data ?? []).map((o) => ({ namn: o.namn, spar: o.spar, malbild: o.malbild, mal_2045: o.mal_2045 })),
      styrande_dokument: (dok.data ?? []).map((d) => ({
        namn: d.namn, utgivare: d.utgivare, typ: d.typ, giltig: [d.giltig_from, d.giltig_tom].filter(Boolean).join("-"),
        originalet_finns_i_rodret: !!d.systemdokument_id, ar_utkast: d.utkast,
        krav: (krav.data ?? []).filter((k) => k.dokument_id === d.id).map((k) => ({
          nyckel: k.nyckel, text: k.text, malvarde: k.malvarde, malar: k.malar, citat_ur_dokumentet: k.citat,
          hallbarhetsomrade: k.hallbarhetsomrade_id ? omrNamn.get(k.hallbarhetsomrade_id) : null,
        })),
      })),
      verksamhetsmal: malen.map((m) => ({
        titel: m.titel, beskrivning: m.beskrivning?.slice(0, 400), enhet: namn.get(m.enhet_id),
        hallbarhet: [
          m.hallbarhetsomrade_id && { omrade: omrNamn.get(m.hallbarhetsomrade_id), bidrag: m.hallbarhet_bidrag },
          m.hallbarhetsomrade2_id && { omrade: omrNamn.get(m.hallbarhetsomrade2_id), bidrag: m.hallbarhet_bidrag2 },
        ].filter(Boolean),
      })),
      kpi_varden: [...senaste.values()].map((v) => ({
        matt: kpiNamn.get(v.kpi_id)?.text, enhet_for_varde: kpiNamn.get(v.kpi_id)?.enhet_for_varde,
        riktning: kpiNamn.get(v.kpi_id)?.riktning, niva: v.niva, enhet: v.enhet ? namn.get(v.enhet) : "Hela organisationen",
        ar: v.ar, varde: v.varde, foregaende: v.forra ?? null, benchmark: v.benchmark,
      })),
      omradesprofiler: (profil.data ?? []).filter((p) => !tillaten || tillaten.has(p.enhet_id)).map((p) => ({ ...p, enhet: namn.get(p.enhet_id) })),
    };

    return aiJson<StyrningsAnalys>({
      system: SYSTEM,
      user: `Analysera hur verksamhetsmålen svarar mot de styrande dokumenten. Underlag i JSON:\n${JSON.stringify(underlag)}`,
      schemaNamn: "styrningsanalys",
      schema: SCHEMA,
    });
  });
