import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { hamtaOmradesunderlag, OMRADES_REGLER } from "@/lib/omradesunderlag.server";
import { hamtaStyrandeUnderlag, STYRANDE_REGLER } from "@/lib/styrande-underlag.server";

const Input = z.object({
  titel: z.string(),
  beskrivning: z.string().optional().default(""),
  affarsplansmal: z.string().optional().default(""),
  enhetId: z.string().optional(),
  malId: z.string().optional(),
});

const AktiviteterResponse = z.object({
  aktiviteter: z.array(
    z.object({
      titel: z.string(),
      beskrivning: z.string(),
      forslag_ansvarig: z.string().optional().default(""),
    }),
  ),
  for_lite: z.string().optional().default(""),
});
export type AktivitetsforslagResult = z.infer<typeof AktiviteterResponse>;

const MattResponse = z.object({
  matt: z.array(
    z.object({
      namn: z.string(),
      enhet: z.string(),
      malvarde: z.string(),
      motivering: z.string(),
    }),
  ),
});
export type MattforslagResult = z.infer<typeof MattResponse>;

async function callGemini(system: string, user: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error("AI_API_KEY saknas");
  const res = await fetch("https://example.invalid/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(aiFelmeddelande(res.status));
  const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return payload.choices?.[0]?.message?.content ?? "";
}

const CONTEXT = `Hjälp en organisation att konkretisera sina verksamhetsmål utifrån det aktuella underlaget. Utgå inte från förutbestämda affärsmål, verksamhetsform eller ägarförhållanden. Svara på svenska.`;

export const foreslaAktiviteter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const [styrande, omrade] = await Promise.all([
      hamtaStyrandeUnderlag(context.supabase),
      hamtaOmradesunderlag(context.supabase, { enhetId: data.enhetId, malId: data.malId }),
    ]);
    const system = `${CONTEXT}

${STYRANDE_REGLER}
Du föreslår 4-6 konkreta, genomförbara aktiviteter (handlingar) för att uppnå ett
verksamhetsmål. Aktiviteterna ska tillsammans täcka målets bredd, vara olika i karaktär
(t.ex. planering, genomförande, mätning, kommunikation) och gå att bocka av.

VIKTIGT: Gissa aldrig. Om målets titel och beskrivning tillsammans är för tunna för att
förstå vad målet faktiskt handlar om (t.ex. "test", "testmål", "mål 1", enstaka ord,
platshållartext eller ingen beskrivning alls som förklarar vad som ska uppnås), föreslå
INGA aktiviteter. Lämna då "aktiviteter" tom och skriv i "for_lite" en vänlig mening på
svenska, du-tilltal, om vad som behöver beskrivas mer. Affärsmålet ensamt räcker inte.

Svara ENDAST med JSON i exakt detta format:
{
  "aktiviteter": [
    { "titel": "Kort actionrubrik", "beskrivning": "1-2 meningar om vad som ska göras och hur", "forslag_ansvarig": "T.ex. Enhetschef, Fastighetschef" }
  ],
  "for_lite": ""
}`;
    const user = `Verksamhetsmål: "${data.titel}"
Beskrivning: "${data.beskrivning || "(ingen)"}"
Kopplat affärsmål: "${data.affarsplansmal || "(inget)"}"

Föreslå aktiviteter.

UNDERLAG, STYRANDE DOKUMENT:
${styrande || "(inga inlästa)"}${omrade ? `\n\n${OMRADES_REGLER}\n\n${omrade}` : ""}`;
    const content = await callGemini(system, user);
    return AktiviteterResponse.parse(JSON.parse(content));
  });

export const foreslaMatt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const [styrande, omrade] = await Promise.all([
      hamtaStyrandeUnderlag(context.supabase),
      hamtaOmradesunderlag(context.supabase, { enhetId: data.enhetId, malId: data.malId }),
    ]);
    const system = `${CONTEXT}

${STYRANDE_REGLER}
Du föreslår 3-5 mätetal (nyckeltal/KPI:er) som mäter effekten av ett verksamhetsmål.
Blanda gärna kvantitativa mått (kr/m², %, st, index) med ett kvalitativt mått där det passar.
Varje mätetal ska ha realistiskt målvärde och kort motivering.

Svara ENDAST med JSON:
{
  "matt": [
    { "namn": "NKI - Nöjd kund index", "enhet": "index", "malvarde": "75", "motivering": "Mäter kundnöjdhet på en skala 0-100." }
  ]
}`;
    const user = `Verksamhetsmål: "${data.titel}"
Beskrivning: "${data.beskrivning || "(ingen)"}"
Kopplat affärsmål: "${data.affarsplansmal || "(inget)"}"

Föreslå mätetal. Utgå i första hand från mått som redan finns i de styrande dokumenten.

UNDERLAG, STYRANDE DOKUMENT:
${styrande || "(inga inlästa)"}${omrade ? `\n\n${OMRADES_REGLER}\n\n${omrade}` : ""}`;
    const content = await callGemini(system, user);
    return MattResponse.parse(JSON.parse(content));
  });
