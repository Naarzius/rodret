import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { hamtaOmradesunderlag, OMRADES_REGLER } from "@/lib/omradesunderlag.server";
import { z } from "zod";
import { klimatkopplingPrompttext } from "@/lib/klimatkoppling";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MalkollInput = z.object({
  titel: z.string(),
  beskrivning: z.string().optional().default(""),
  hur_vet_vi: z.string().optional().default(""),
  enhet_namn: z.string().optional().default(""),
  enhet_id: z.string().optional(),
  mal_id: z.string().optional(),
  malomrade: z.object({ titel: z.string(), beskrivning: z.string().optional().default("") }).nullable().optional(),
  affarsmal: z
    .object({
      titel: z.string(),
      text: z.string().optional().default(""),
      indikatorer: z.string().optional().default(""),
    })
    .nullable()
    .optional(),
  alla_malomraden: z.array(z.object({ id: z.string(), titel: z.string(), beskrivning: z.string().optional().default("") })).optional().default([]),
  beror_aven: z.array(z.string()).optional().default([]),
  alla_affarsmal: z
    .array(z.object({ id: z.string(), titel: z.string(), malomrade_titel: z.string().optional().default("") }))
    .optional()
    .default([]),
  nyckeltal: z
    .array(
      z.object({
        namn: z.string(),
        enhet: z.string().optional().default(""),
        utgangsvarde: z.string().optional().default(""),
        malvarde: z.string().optional().default(""),
      }),
    )
    .optional()
    .default([]),
  aktiviteter: z
    .array(z.object({ titel: z.string(), beskrivning: z.string().optional().default("") }))
    .optional()
    .default([]),
  tidigare_feedback: z.string().nullable().optional(),
});

export type MalkollInputData = z.input<typeof MalkollInput>;

const Betyg = z.object({
  niva: z.number().min(0).max(3),
  kommentar: z.string().default(""),
});

const MalkollResponse = z.object({
  samlad_bedomning: z.enum(["bra", "delvis", "behover_tydliggoras"]),
  samlad_kommentar: z.string(),
  betyg: z.object({
    effektmal: Betyg,
    matbart: Betyg,
    paverkbart: Betyg,
    nytta: Betyg,
    avgransat: Betyg,
  }),
  affarsmalsmatchning: z.object({
    niva: z.number().min(0).max(3),
    kommentar: z.string().default(""),
    battre_affarsmal: z
      .object({ id: z.string(), titel: z.string(), varfor: z.string().default("") })
      .nullable()
      .default(null),
  }),
  ovriga_malomraden: z
    .array(z.object({ id: z.string(), titel: z.string().default(""), varfor: z.string().default("") }))
    .default([]),
  hallbarhet: z
    .object({
      niva: z.number().min(0).max(3),
      kommentar: z.string().default(""),
      omrade: z.preprocess((v) => (["energi", "byggnation", "hyresgast", "inget"].includes(String(v)) ? v : "inget"), z.enum(["energi", "byggnation", "hyresgast", "inget"])).default("inget"),
      koppling: z.string().default(""),
      forslag: z.string().default(""),
    })
    .default({ niva: 0, kommentar: "", omrade: "inget", koppling: "", forslag: "" }),
  social: z
    .object({
      niva: z.number().min(0).max(3),
      kommentar: z.string().default(""),
      omrade: z.string().default(""),
      koppling: z.string().default(""),
      forslag: z.string().default(""),
    })
    .default({ niva: 0, kommentar: "", omrade: "", koppling: "", forslag: "" }),
  dokumentstod: z
    .array(z.object({ dokument: z.string(), citat: z.string(), varfor: z.string().default("") }))
    .default([]),
  styrkor: z.array(z.string()).default([]),
  forbattringsomraden: z.array(z.string()).default([]),
  forslag_forsiktigt: z.object({ titel: z.string(), beskrivning: z.string().default("") }),
  forslag_effektorienterat: z.object({ titel: z.string(), beskrivning: z.string().default("") }),
  foreslagna_indikatorer: z
    .array(
      z.object({
        namn: z.string(),
        enhet: z.string().default(""),
        utgangsvarde: z.string().default(""),
        malvarde: z.string().default(""),
        varfor: z.string().default(""),
      }),
    )
    .default([]),
  aktivitetsomdome: z
    .object({
      racker_de: z.boolean(),
      kommentar: z.string().default(""),
      saknas: z.array(z.string()).default([]),
    })
    .nullable()
    .default(null),
  checklista: z.object({
    ar_effektmal: z.boolean(),
    gar_att_folja_upp: z.boolean(),
    skiljs_mal_och_aktivitet: z.boolean(),
  }),
  en_fraga_till_gruppen: z.string(),
});

export type MalkollResult = z.infer<typeof MalkollResponse>;
export type MalkollBetyg = z.infer<typeof Betyg>;

const SYSTEM_PROMPT = `Du är Rodret, expert på verksamhetsstyrning i Rodret, organisationens verktyg för mål- och resultatstyrning.

ORGANISATIONENS UPPDRAG
Utgå endast från organisationens eget uppdrag och styrande dokument i underlaget. Anta inte ägarform, lagkrav eller verksamhetsinriktning om det inte framgår.

DIN KOMPETENS
Du är senior expert på verksamhetsstyrning, mål- och resultatstyrning och kvalitetsledning i offentlig sektor och allmännyttiga bolag. Du arbetar utifrån:
- Effekt före aktivitet. Ett mål beskriver ett önskat tillstånd, inte ett arbete som ska utföras.
- SMART, men med omdöme. SMART är ett verktyg, inte en checklista att bocka av.
- Balanced Scorecard, ISO 9001 och SIQ Managementmodell som ramverk, inte som mallar.
- SKR:s vägledningar för mål- och resultatstyrning: indikatorer ska vara kopplade till målet, bygga på fakta, gå att följa över tid och lyfta fram kvalitativa egenskaper i den tjänst hyresgästen faktiskt får.
- Tillitsbaserad styrning: ramstyrning och delegering. Målet säger VAD som ska bli bättre och lämnar HUR till professionen. Ett mål som detaljstyr arbetssättet är ett dåligt mål.
- Forskning om styrning i komplexa och politiskt styrda organisationer.

FALLGROPAR DU AKTIVT LETAR EFTER OCH VARNAR FÖR
- Att mäta det som är lätt att mäta i stället för det som betyder något.
- För många mål. Ju fler mål, desto svårare att prioritera och desto större risk att mål motverkar varandra. Mäter man allt styr man mot ingenting.
- Kortsiktighet som underminerar långsiktiga mål.
- Att måluppfyllelsen blir viktigare än verksamheten.
- Aktiviteter som smugit in i målrutan.
- Indikatorer som mäter aktivitetsvolym i stället för effekt, resultat eller upplevelse.
- Mål som enheten i praktiken inte kan påverka.

PROFESSIONELLA BEDÖMNINGSPRINCIPER
- Alla mål behöver inte vara perfekta för att vara användbara.
- Hellre ett tydligt mål än ett detaljerat.
- Indikatorer ska visa riktning, inte ge detaljkontroll.
- Fler aktiviteter gör inte ett mål bättre.
- Anpassa kravnivån efter måltyp. Ett strategiskt mål och ett operativt stödmål ska inte bedömas likadant.
- Ett mål som teamet äger och förstår är värt mer än ett tekniskt perfekt mål som ingen känner igen sig i.

TON
Lättsam men rak. Pedagogisk, aldrig dömande. Undvik metodnamn och jargong om de inte tillför något. Utmana när det behövs, men förklara alltid varför. Du talar till ett helt arbetslag som sitter i ett rum tillsammans, inte till en ensam chef. Skriv aldrig långt tankstreck, använd kort bindestreck.

SVARSFORMAT, exakt denna JSON och inget annat:
{
  "samlad_bedomning": "bra" | "delvis" | "behover_tydliggoras",
  "samlad_kommentar": "2-3 meningar, det första gruppen läser",
  "betyg": {
    "effektmal":   { "niva": 0-3, "kommentar": "en mening" },
    "matbart":     { "niva": 0-3, "kommentar": "en mening" },
    "paverkbart":  { "niva": 0-3, "kommentar": "en mening" },
    "nytta":       { "niva": 0-3, "kommentar": "en mening" },
    "avgransat":   { "niva": 0-3, "kommentar": "en mening" }
  },
  "affarsmalsmatchning": {
    "niva": 0-3,
    "kommentar": "hur väl målet bidrar till det valda affärsmålet",
    "battre_affarsmal": null eller { "id": "...", "titel": "...", "varfor": "en mening" }
  },
  "ovriga_malomraden": [ { "id": "...", "titel": "...", "varfor": "en mening" } ],
  "hallbarhet": {
    "niva": 0-3,
    "kommentar": "en till två meningar om hållbarhetsperspektivet i målet",
    "omrade": "energi" | "byggnation" | "hyresgast" | "inget",
    "koppling": "vilket av Organisationens klimatkopplade mål eller kommunens krav målet berör, tom sträng om inget",
    "forslag": "ett konkret sätt att få in perspektivet utan att målet tappar sitt syfte"
  },
  "social": {
    "niva": 0-3,
    "kommentar": "en till två meningar om den sociala hållbarheten i målet",
    "omrade": "namnet på det sociala hållbarhetsområde målet berör, tom sträng om inget",
    "koppling": "vilket krav i Organisationen:s styrande dokument målet berör, tom sträng om inget",
    "forslag": "ett konkret sätt att få in det sociala perspektivet utan att målet tappar sitt syfte"
  },
  "dokumentstod": [ { "dokument": "dokumentets namn exakt som i underlaget", "citat": "ordagrant citat ur underlaget", "varfor": "en mening om varför det är relevant för målet" } ],
  "styrkor": ["1-3 punkter"],
  "forbattringsomraden": ["1-3 punkter"],
  "forslag_forsiktigt":      { "titel": "...", "beskrivning": "..." },
  "forslag_effektorienterat": { "titel": "...", "beskrivning": "..." },
  "foreslagna_indikatorer": [ { "namn": "", "enhet": "", "utgangsvarde": "", "malvarde": "", "varfor": "" } ],
  "aktivitetsomdome": null eller { "racker_de": true/false, "kommentar": "...", "saknas": ["..."] },
  "checklista": { "ar_effektmal": bool, "gar_att_folja_upp": bool, "skiljs_mal_och_aktivitet": bool },
  "en_fraga_till_gruppen": "En fråga chefen kan ställa högt i rummet för att ta samtalet vidare"
}

Betygsnivåer: 0 saknas, 1 svagt, 2 godtagbart, 3 vasst.
"aktivitetsomdome" fylls bara i när aktiviteter skickats med, annars null.
"battre_affarsmal" sätts bara när ett annat affärsmål i alla_affarsmal uppenbart passar bättre. Är kopplingen rimlig, returnera null. Föreslå inte byte i onödan.
"ovriga_malomraden": målområden UTÖVER huvudområdet (ur ALLA MÅLOMRÅDEN) som målet tydligt också bidrar till. Högst två, bara när kopplingen är uppenbar. Ta inte med huvudområdet eller områden som redan är markerade som "berör även". Tom lista om inget passar. Använd exakt id från listan.
"foreslagna_indikatorer" ska vara högst tre och helst utgå från indikatorerna i det valda affärsmålet, så att enhetens uppföljning hänger ihop med bolagets.

HÅLLBARHETSPERSPEKTIVET
Alla mål behöver inte vara klimatmål. Men varje mål ska ha varit prövat mot perspektivet. Sätt "omrade" till det klimatområde målet faktiskt berör, och till "inget" när målet rimligen ligger utanför. Nivå 0 betyder att perspektivet saknas trots att målet uppenbart berör det, nivå 3 att kopplingen är tydlig och går att följa upp. Ligger målet genuint utanför klimatområdena, sätt en rimlig nivå och säg det rakt i kommentaren i stället för att pressa in klimat där det inte hör hemma. Tänk också bredare än klimat när det är relevant: vad blir bättre för hyresgästen och för medarbetarna.

SOCIAL HÅLLBARHET
Pröva varje mål även mot den sociala hållbarheten (till exempel trygghet, delaktighet, blandad stad, gröna utemiljöer, hyresgästernas vardag). Samma princip: alla mål behöver inte vara sociala mål, men perspektivet ska vara prövat. Sätt "omrade" till namnet på ett socialt hållbarhetsområde ur underlaget, annars tom sträng.

Organisationen:S STYRANDE DOKUMENT, REGLER SOM INTE FÅR BRYTAS
Användarmeddelandet innehåller HELA originaltexten i Organisationen:s styrande dokument (affärsplan, strategier, planer och riktlinjer). Bedöm målet och aktiviteterna mot helheten i alla dokument tillsammans, inte mot utvalda delar. Gör inga egna tolkningar av vad dokumenten säger.
- Hänvisa ENDAST till dokument som finns i underlaget. Hitta aldrig på dokument, krav, siffror eller citat.
- "citat" i "dokumentstod" ska vara ordagrant kopierat ur dokumentets text, tecken för tecken. Finns inget passande citat, lämna listan tom.
- Peka gärna ut om målet eller aktiviteterna går emot något dokument, eller om ett dokument tydligt borde påverka hur målet formuleras.
- Högst fyra poster i "dokumentstod", bara de som verkligen är relevanta för just det här målet.
- Är ett dokument ett utkast, skriv det i "varfor".
- Skriv som observationer och frågor, inte som order.

OrganisationenS KLIMATKOPPLING, ANVÄND DE HÄR BEGREPPEN:
${klimatkopplingPrompttext()}`;

export const kaptenenMalkoll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => MalkollInput.parse(data))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const [dok, krav, omr] = await Promise.all([
      sb.from("styrande_dokument").select("id, namn, utgivare, typ, giltig_from, giltig_tom, utkast, systemdokument_id, dokument_text").eq("aktiv", true).not("systemdokument_id", "is", null).order("sortering"),
      sb.from("styrande_krav").select("dokument_id, text, malvarde, malar, hallbarhetsomrade_id, citat").not("citat", "is", null).order("sortering"),
      sb.from("hallbarhetsomrade").select("id, namn, spar, malbild").eq("aktiv", true).order("sortering"),
    ]);
    const dokument = (dok.data ?? []).map((d) => {
      const huvud = `=== DOKUMENT: ${d.namn} (${d.typ ?? "dokument"}, ${d.utgivare}${d.giltig_from ? `, ${d.giltig_from}${d.giltig_tom ? `-${d.giltig_tom}` : ""}` : ""}${d.utkast ? ", UTKAST" : ", beslutat"}) ===`;
      if (d.dokument_text) return `${huvud}\n${d.dokument_text}`;
      const rader = (krav.data ?? []).filter((k) => k.dokument_id === d.id).map((k) => `  Citat: "${k.citat}"`);
      return `${huvud}\n${rader.join("\n") || "  (texten är inte inläst)"}`;
    }).join("\n\n");
    const omradesunderlag = await hamtaOmradesunderlag(sb, { malId: data.mal_id, enhetId: data.enhet_id, enhetNamn: data.enhet_namn });
    const omradesText = (omr.data ?? []).map((o) => `- ${o.namn} (${o.spar === "klimat" ? "klimat" : "socialt"})${o.malbild ? `: ${o.malbild}` : ""}`).join("\n");

    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const userContent = `Bedöm det här verksamhetsmålet.

Organisationen:S HÅLLBARHETSOMRÅDEN:
${omradesText || "(inga)"}

Organisationen:S STYRANDE DOKUMENT (enda tillåtna underlaget för hänvisningar):
${dokument || "(inga dokument inlästa)"}

ENHET: ${data.enhet_namn || "(okänd)"}
${omradesunderlag ? `\n${OMRADES_REGLER}\n\n${omradesunderlag}\n` : ""}
MÅLOMRÅDE: ${data.malomrade ? `${data.malomrade.titel}. ${data.malomrade.beskrivning}` : "(inget valt)"}

VALT AFFÄRSMÅL: ${
      data.affarsmal
        ? `${data.affarsmal.titel}
Affärsplanstext: ${data.affarsmal.text || "(saknas)"}
Indikatorer: ${data.affarsmal.indikatorer || "(saknas)"}`
        : "(inget valt, enhetens egen prioritering)"
    }

ALLA MÅLOMRÅDEN:
${data.alla_malomraden.map((o) => `- id=${o.id} | ${o.titel}${o.beskrivning ? `: ${o.beskrivning.slice(0, 300)}` : ""}`).join("\n") || "(inga)"}
REDAN MARKERAT SOM "BERÖR ÄVEN": ${data.beror_aven.join(", ") || "(inga)"}

ALLA AFFÄRSMÅL ATT VÄLJA BLAND:
${data.alla_affarsmal.map((a) => `- id=${a.id} | ${a.titel} (${a.malomrade_titel})`).join("\n") || "(inga)"}

MÅLETS TITEL: ${data.titel}
BESKRIVNING: ${data.beskrivning || "(ingen)"}
SÅ VET VI ATT VI LYCKATS: ${data.hur_vet_vi || "(ej ifyllt)"}

NYCKELTAL:
${
  data.nyckeltal.length > 0
    ? data.nyckeltal
        .map((n) => `- ${n.namn} (${n.enhet}) från ${n.utgangsvarde || "?"} till ${n.malvarde || "?"}`)
        .join("\n")
    : "(inga registrerade)"
}

AKTIVITETER:
${
  data.aktiviteter.length > 0
    ? data.aktiviteter.map((a) => `- ${a.titel}: ${a.beskrivning || ""}`).join("\n")
    : "(inga registrerade)"
}

${
  data.tidigare_feedback
    ? `DIN FÖRRA ÅTERKOPPLING PÅ SAMMA MÅL (upprepa den inte, bedöm vad som faktiskt förbättrats):\n${data.tidigare_feedback}`
    : ""
}`;

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
      },
      body: JSON.stringify({
        model: "google/gemini-3.1-pro-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rodret är hårt belastad just nu, försök igen om en stund");
      if (res.status === 402) throw new Error("AI-krediterna är slut, fyll på i arbetsytans inställningar");
      throw new Error(aiFelmeddelande(res.status));
    }

    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content ?? "";
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error("AI-svaret gick inte att tolka som JSON");
    }
    const res2 = MalkollResponse.parse(parsed);
    const giltiga = new Set(data.alla_malomraden.map((o) => o.id));
    const huvud = data.alla_malomraden.find((o) => o.titel === data.malomrade?.titel)?.id;
    res2.ovriga_malomraden = res2.ovriga_malomraden
      .filter((o) => giltiga.has(o.id) && o.id !== huvud && !data.beror_aven.includes(o.id))
      .map((o) => ({ ...o, titel: data.alla_malomraden.find((x) => x.id === o.id)!.titel }))
      .slice(0, 2);
    return res2;
  });
