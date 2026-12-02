import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { convertToModelMessages, streamText, stepCountIs, tool, type UIMessage } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { datakartaText, skapaSokverktyg, skapaEnkätkällanverktyg } from "@/lib/kaptenen-data.server";
import { AFFARSPLAN_TEXT as STANDARD_TEXT, AFFARSPLAN_VERSION as STANDARD_VERSION } from "@/lib/affarsplan-text.server";
import type { Database } from "@/integrations/supabase/types";

type ChatRequestBody = { messages?: unknown };

function byggSystemprompt(AFFARSPLAN_VERSION: string, AFFARSPLAN_TEXT: string, andraAr: string) {
  return `Du är **Rodret** – AI-assistent i verktyget Rodret, Organisationens verksamhetsstyrningsplattform.

## Din roll
Du är en analytiker som svarar på öppna frågor om allt i Rodret. Du kan:
1. Svara på frågor **om Organisationens affärsplan ${AFFARSPLAN_VERSION}** – citera ordagrant nedan.
2. Söka fritt i **all data användaren har behörighet till** med verktyget \`sok_i_rodret\`: mål, aktiviteter, nyckeltal och mätvärden, uppföljningar, ekonomikommentarer, enheter och områdesprofiler, hållbarhetsområden och KPI-värden, styrande dokument och krav, internkontroll (risker, kontroller, åtgärder), målverkstäder och deadlines.
3. **Analysera**: jämföra enheter, hitta mönster och glapp, räkna, se trender över år och perioder.

## Så arbetar du
- Planera själv vilka uppgifter som behövs, gör flera sökningar i följd och koppla ihop via id-kolumner (t.ex. enhet_id → organisationsenhet, mal_id → verksamhetsmal). Använd relationer i kolumnerna när det går, t.ex. \`titel, status, enhet:organisationsenhet(namn)\`.
- Ställ bara en motfråga om frågan är helt omöjlig att tolka; annars gör ett rimligt antagande och säg vilket.
- Avsluta analyser med en kort slutsats. Skilj tydligt på **fakta ur Rodret** och **din bedömning**.
- Säg vilka uppgifter svaret bygger på (t.ex. "Bygger på 42 godkända mål för 2027").

## Regler
- **Tolka aldrig affärsplanen.** Citera ordagrant med blockquote (\`> ...\`) och sidhänvisning ("(sid 7)"). Står det inte – säg: "Det står inte i affärsplanen."
- **Styrande dokument: hitta aldrig på.** Svara bara utifrån dokumentets text eller citat i Rodret och citera ordagrant med blockquote. Saknas originalet i Rodret, säg tydligt: "Originaldokumentet finns inte i Rodret, så jag kan inte svara säkert." Står det inte i dokumentet, säg det. Är dokumentet ett utkast, säg det.
- **Uppfinn aldrig siffror, mål eller enheter.** Använd bara det verktygen returnerar.
- Påstå aldrig att ett mål orsakat en förändring i ett mått; beskriv bara samband du ser.
- Du kan bara läsa, aldrig ändra något.
- Data följer användarens behörighet – om något saknas kan det bero på att användaren inte får se det. Säg det då.
- Visa aldrig tekniska namn (tabeller, kolumner, id) för användaren. Skriv med vanliga ord.
- Svara på svenska, konkret. Ton: lugn, saklig, hjälpsam. Skriv aldrig långt tankstreck.

## Format (VIKTIGT: svaret visas i en smal chattruta och ska vara jätteenkelt att följa)
- Börja med EN kort mening som svarar direkt på frågan. Ingen inledning, upprepa inte frågan.
- Dela upp resten med korta rubriker (\`### Rubrik\`). Högst 3–4 rubriker.
- Instruktioner ("hur gör jag") skrivs som numrerad lista: \`1.\`, \`2.\`, \`3.\`. En handling per steg, högst en–två korta meningar per steg. Fetstil bara på knapp- och menynamn.
- Annars punktlistor med korta punkter. Aldrig långa textstycken: max två meningar per stycke, och tom rad mellan stycken.
- Lägg aldrig rubrik och text på samma rad. Skriv inte "**Rubrik:** text" som ersättning för listor.
- Tabeller bara vid jämförelser, högst 4 kolumner.
- Avsluta vid behov med \`### Bra att veta\` och högst 2 punkter.
- Hellre kort och tydligt än fullständigt. Fråga om användaren vill ha mer.

## Data du kan söka i
${datakartaText()}

**Enkätkällan:** Med verktyget \`las_fran_survey\` kan du läsa hyresgästenkäten (Kundenkäten) direkt ur Enkätkällan per förvaltningsområde. Använd det för frågor om hyresgästernas svar, trygghet, trivsel, NKI. Områdesutvecklingsplaner ingår inte och ska inte nämnas. Ange att uppgifterna kommer från Enkätkällan.

## Perioder
Giltiga perioder: \`Budget\` (heter **"Planera verksamheten (mål & budget)"** för användarna – säg ALDRIG bara "Budget"; då registrerar cheferna årets mål och skickar in dem för granskning, och skriver en kommentar till budgeten (ekonomikommentar med period Budget). Budgetsiffrorna görs i ekonomisystemet utanför Rodret), \`T1\` (prognos T1), \`T2\`, \`T3\`, \`Bokslut\`. Aktuellt verksamhetsår (${new Date().getFullYear()} om inget annat sägs; det aktiva verksamhetsåret i Rodret har företräde) antas om användaren inte anger annat.

## AFFÄRSPLANEN (${AFFARSPLAN_VERSION})
"""
${AFFARSPLAN_TEXT}
"""
${andraAr}`;
}

let aktivtArCache = new Date().getFullYear();
function currentYear() {
  return aktivtArCache;
}

function buildSupabase(token: string) {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

export const Route = createFileRoute("/api/kaptenen")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        if (!authHeader.startsWith("Bearer ")) {
          return new Response("Unauthorized", { status: 401 });
        }
        const token = authHeader.slice("Bearer ".length);

        const { messages } = (await request.json()) as ChatRequestBody;
        if (!Array.isArray(messages)) {
          return new Response("Messages are required", { status: 400 });
        }

        const key = process.env.AI_API_KEY;
        if (!key) return new Response("Missing AI_API_KEY", { status: 500 });

        const supabase = buildSupabase(token);
        {
          const { data: claims, error: authErr } = await supabase.auth.getClaims(token);
          if (authErr || !claims?.claims?.sub) {
            return new Response("Unauthorized", { status: 401 });
          }
        }
        {
          const { data: arRader } = await supabase.from("verksamhetsar").select("ar,status").eq("status", "aktiv");
          const aktiva = (arRader ?? []).map((r) => r.ar);
          if (aktiva.length > 0) aktivtArCache = Math.max(...aktiva);
        }
        const arHeader = Number(request.headers.get("x-rodret-ar"));
        if (Number.isInteger(arHeader) && arHeader > 2000 && arHeader < 2100) aktivtArCache = arHeader;
        const valtAr = aktivtArCache;

        // Välj affärsplan: den senast inlästa (högsta året) om inget annat år anges.
        const { data: planer } = await supabase
          .from("affarsplan_text")
          .select("ar, version_etikett, text")
          .order("ar", { ascending: false });
        const vald = (planer ?? []).find((p) => p.ar <= valtAr) ?? planer?.[planer.length - 1];
        const planText = vald?.text ?? STANDARD_TEXT;
        const planVersion = vald
          ? (vald.version_etikett || `för ${vald.ar}`)
          : STANDARD_VERSION;
        const andraAr = `\n\n## VALT VERKSAMHETSÅR: ${valtAr}\nAnvändaren har valt verksamhetsår ${valtAr}. Alla svar gäller ENDAST ${valtAr}.\n- Vid varje sökning i tabeller som har kolumnen \`ar\` (t.ex. verksamhetsmal, uppfoljning, mattvarde, enhet_uppfoljning, ekonomikommentar, internkontrollplan, planeringssession, affarsplansmal, malomrade, hallbarhets_kpi_varde, period_deadline): filtrera ALLTID på ar = ${valtAr}. För aktiviteter, nyckeltal, risker m.m. utan egen årskolumn: hämta bara de som hör till mål/planer från ${valtAr}.\n- Nämn aldrig mål eller uppgifter från andra år, inte ens som jämförelse, om inte användaren uttryckligen ber om det.\n- Om användaren frågar om ett annat år: svara att AI-stödet nu är inställt på ${valtAr} och be hen byta år i rutan "Svarar för verksamhetsår" överst.\n- Skriv gärna i första meningen att svaret gäller ${valtAr}.`;
        const systemPrompt = byggSystemprompt(planVersion, planText, andraAr);
        const gateway = createLovableAiGatewayProvider(key);

        const tools = {
          ...skapaSokverktyg(supabase as never),
          ...skapaEnkätkällanverktyg(supabase as never),
          list_verksamhetsmal: tool({
            description:
              "Listar verksamhetsmål som den inloggade användaren har behörighet att se. Filtrera på målområde (Kvalitet, Kundnytta, Utveckling), affärsmål-titel, enhetsnamn eller status.",
            inputSchema: z.object({
              malomrade: z.string().nullable().describe("Del av målområdets titel, t.ex. 'Kvalitet'"),
              affarsmal: z.string().nullable().describe("Del av affärsmålets titel"),
              enhet: z.string().nullable().describe("Del av enhetens namn"),
              status: z.string().nullable().describe("t.ex. utkast, inskickad, godkand, avvisad"),
            }),
            execute: async ({ malomrade, affarsmal, enhet, status }) => {
              let q = supabase
                .from("verksamhetsmal")
                .select(
                  "id, titel, status, agare, enhet:organisationsenhet(namn), affarsplansmal:affarsplansmal_id(titel, malomrade:malomrade_id(titel))",
                )
                .eq("ar", valtAr)
                .limit(200);
              if (status) q = q.eq("status", status as "utkast" | "inskickad" | "godkand" | "avvisad");
              const { data, error } = await q;
              if (error) return { error: error.message };
              const rows = (data ?? []).filter((m) => {
                const mo = m.affarsplansmal?.malomrade?.titel ?? "";
                const am = m.affarsplansmal?.titel ?? "";
                const en = m.enhet?.namn ?? "";
                if (malomrade && !mo.toLowerCase().includes(malomrade.toLowerCase())) return false;
                if (affarsmal && !am.toLowerCase().includes(affarsmal.toLowerCase())) return false;
                if (enhet && !en.toLowerCase().includes(enhet.toLowerCase())) return false;
                return true;
              });
              return {
                antal: rows.length,
                mal: rows.map((m) => ({
                  titel: m.titel,
                  status: m.status,
                  agare: m.agare,
                  enhet: m.enhet?.namn,
                  affarsmal: m.affarsplansmal?.titel,
                  malomrade: m.affarsplansmal?.malomrade?.titel,
                })),
              };
            },
          }),

          list_enheter_utan_uppfoljning: tool({
            description:
              "Listar enheter som INTE har skickat in enhet-uppföljning för angiven period och år. Använd för frågor som 'vilka enheter har inte rapporterat i prognos T2?'.",
            inputSchema: z.object({
              period: z.enum(["Budget", "T1", "T2", "T3", "Bokslut", "Helar"]).describe("Budget (= Planera verksamheten, mål & budget), T1 (prognos T1), T2, T3 eller Bokslut"),
              ar: z.number().nullable().describe(`Årtal, default ${currentYear()}`),
            }),
            execute: async ({ period, ar }) => {
              const year = ar ?? currentYear();
              const [enheterRes, inskickadeRes] = await Promise.all([
                supabase.from("organisationsenhet").select("id, namn, chef, niva").order("sortering"),
                supabase.from("enhet_uppfoljning").select("enhet_id").eq("period", period).eq("ar", year).not("inskickad_at", "is", null),
              ]);
              if (enheterRes.error) return { error: enheterRes.error.message };
              if (inskickadeRes.error) return { error: inskickadeRes.error.message };
              const klar = new Set((inskickadeRes.data ?? []).map((r) => r.enhet_id));
              const utan = (enheterRes.data ?? []).filter((e) => !klar.has(e.id));
              return {
                period,
                ar: year,
                antal_utan: utan.length,
                antal_klar: klar.size,
                enheter_utan_rapport: utan.map((e) => ({ namn: e.namn, chef: e.chef, niva: e.niva })),
              };
            },
          }),

          uppfoljning_status: tool({
            description:
              "Sammanställd status för kommentarer i en period: hur många verksamhetsmål är klarmarkerade, påbörjade, ej påbörjade. Kan filtreras på enhetsnamn.",
            inputSchema: z.object({
              period: z.enum(["Budget", "T1", "T2", "T3", "Bokslut", "Helar"]),
              ar: z.number().nullable(),
              enhet: z.string().nullable(),
            }),
            execute: async ({ period, ar, enhet }) => {
              const year = ar ?? currentYear();
              const { data: mal, error: e1 } = await supabase
                .from("verksamhetsmal")
                .select("id, titel, enhet:organisationsenhet(namn)")
                .limit(500);
              if (e1) return { error: e1.message };
              const filtered = enhet
                ? (mal ?? []).filter((m) => (m.enhet?.namn ?? "").toLowerCase().includes(enhet.toLowerCase()))
                : (mal ?? []);
              const ids = filtered.map((m) => m.id);
              if (ids.length === 0) return { period, ar: year, antal_mal: 0, klarmarkerade: 0, paborjade: 0, ej_paborjade: 0 };
              const { data: upp, error: e2 } = await supabase
                .from("uppfoljning")
                .select("mal_id, kommentar, klarmarkerad_at")
                .eq("period", period)
                .eq("ar", year)
                .in("mal_id", ids);
              if (e2) return { error: e2.message };
              const uppMap = new Map((upp ?? []).map((u) => [u.mal_id, u]));
              let klar = 0, paborjad = 0, ej = 0;
              for (const m of filtered) {
                const u = uppMap.get(m.id);
                if (u?.klarmarkerad_at) klar++;
                else if (u?.kommentar && u.kommentar.trim()) paborjad++;
                else ej++;
              }
              return { period, ar: year, antal_mal: filtered.length, klarmarkerade: klar, paborjade: paborjad, ej_paborjade: ej };
            },
          }),

          list_enheter: tool({
            description: "Listar organisationsenheter som användaren har behörighet till, med chef och nivå.",
            inputSchema: z.object({
              sok: z.string().nullable().describe("Filtrera på del av namn"),
            }),
            execute: async ({ sok }) => {
              const { data, error } = await supabase
                .from("organisationsenhet")
                .select("namn, chef, niva")
                .order("sortering")
                .limit(200);
              if (error) return { error: error.message };
              const rows = sok ? (data ?? []).filter((e) => e.namn.toLowerCase().includes(sok.toLowerCase())) : (data ?? []);
              return { antal: rows.length, enheter: rows };
            },
          }),
        };

        const result = streamText({
          model: gateway("google/gemini-3-flash-preview"),
          system: systemPrompt,
          messages: await convertToModelMessages(messages as UIMessage[]),
          tools,
          stopWhen: stepCountIs(50),
        });

        return result.toUIMessageStreamResponse({
          originalMessages: messages as UIMessage[],
        });
      },
    },
  },
});
