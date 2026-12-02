import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const MattInput = z.object({
  namn: z.string(),
  enhet: z.string().nullable().optional(),
  malvarde: z.union([z.string(), z.number()]).nullable().optional(),
});

const AktivitetInput = z.object({
  titel: z.string(),
  beskrivning: z.string().nullable().optional(),
  ansvarig: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
});

const AiGranskningInput = z.object({
  titel: z.string(),
  beskrivning: z.string().optional().default(""),
  agare: z.string().optional().default(""),
  enhet: z.string().optional().default(""),
  malomrade: z.object({ titel: z.string(), beskrivning: z.string().nullable().optional() }).nullable().optional(),
  affarsmal: z.object({ titel: z.string(), beskrivning: z.string().nullable().optional() }).nullable().optional(),
  matt: z.array(MattInput).default([]),
  aktiviteter: z.array(AktivitetInput).default([]),
});

const AiGranskningResponse = z.object({
  betyg: z.number().min(1).max(5),
  rekommendation: z.enum(["godkann", "justera", "avvisa"]),
  sammanfattning: z.string(),
  formulering: z.object({ betyg: z.number().min(1).max(5), kommentar: z.string() }),
  koppling: z.object({ betyg: z.number().min(1).max(5), kommentar: z.string() }),
  nyckeltal: z.object({
    betyg: z.number().min(1).max(5),
    kommentar: z.string(),
    forslag: z.array(z.object({ namn: z.string(), enhet: z.string(), malvarde: z.string() })).default([]),
  }),
  aktiviteter: z.object({
    betyg: z.number().min(1).max(5),
    kommentar: z.string(),
    forslag: z.array(z.string()).default([]),
  }),
  fragor_till_chefen: z.array(z.string()).default([]),
  meddelande_till_chefen: z.string(),
});

export type AiGranskningResult = z.infer<typeof AiGranskningResponse>;

const SYSTEM_PROMPT = `Du är senior verksamhetsutvecklare i strateggruppen på Exempelbolaget (Organisationen), ett kommunalt bostadsbolag.
Din uppgift är att granska ett verksamhetsmål som en chef har skickat in, och ge strateggruppen ett kvalificerat beslutsunderlag.

Bedöm målet enligt SMART (Specifikt, Mätbart, Accepterat, Realistiskt, Tidsatt) och utifrån hur väl det bidrar till Organisationens affärsplan.
Var direkt, konkret och konstruktiv. Skriv allt på svenska.

Betygsskala 1-5:
1 = allvarliga brister, bör avvisas
2 = flera brister, behöver arbetas om
3 = ok men kan förbättras
4 = starkt mål med små justeringar
5 = utmärkt, redo att godkännas

Svara ENDAST med giltig JSON i exakt detta format – ingen annan text före eller efter:
{
  "betyg": 1-5 (helhetsbetyg),
  "rekommendation": "godkann" | "justera" | "avvisa",
  "sammanfattning": "2-3 meningar som fångar helheten och motiverar rekommendationen",
  "formulering": { "betyg": 1-5, "kommentar": "Bedömning av titel & beskrivning enligt SMART" },
  "koppling": { "betyg": 1-5, "kommentar": "Hur väl målet knyter an till affärsmål/målområde" },
  "nyckeltal": {
    "betyg": 1-5,
    "kommentar": "Är nyckeltalen mätbara och rimliga? Saknas något?",
    "forslag": [{"namn": "…", "enhet": "st/%/kr/dagar", "malvarde": "…"}]
  },
  "aktiviteter": {
    "betyg": 1-5,
    "kommentar": "Är aktiviteterna konkreta, ansvarssatta och tidsatta?",
    "forslag": ["Konkret aktivitet 1", "Konkret aktivitet 2"]
  },
  "fragor_till_chefen": ["Fråga 1", "Fråga 2"],
  "meddelande_till_chefen": "Färdigt meddelande på 4-8 meningar som strateggruppen kan skicka direkt till chefen. Skriv i du-form, vänligt och professionellt, med tydliga punkter på vad som behöver justeras eller förtydligas. Avsluta med en uppmuntran och en fråga om att återkomma med reviderad version. Om målet är starkt: skriv istället ett kort positivt meddelande som bekräftar godkännandet."
}`;

export const aiGranskaMal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => AiGranskningInput.parse(data))
  .handler(async ({ data }) => {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const mattList =
      data.matt.length > 0
        ? data.matt
            .map(
              (m, i) =>
                `  ${i + 1}. ${m.namn}${m.enhet ? ` (${m.enhet})` : ""}${m.malvarde !== null && m.malvarde !== undefined ? ` – målvärde ${m.malvarde}` : ""}`,
            )
            .join("\n")
        : "  (inga nyckeltal angivna)";

    const aktList =
      data.aktiviteter.length > 0
        ? data.aktiviteter
            .map(
              (a, i) =>
                `  ${i + 1}. ${a.titel}${a.ansvarig ? ` – ansvarig: ${a.ansvarig}` : ""}${a.deadline ? ` – deadline: ${a.deadline}` : ""}${a.beskrivning ? `\n     ${a.beskrivning}` : ""}`,
            )
            .join("\n")
        : "  (inga aktiviteter angivna)";

    const userContent = `VERKSAMHETSMÅL ATT GRANSKA

Titel: ${data.titel}
Beskrivning: ${data.beskrivning || "(ingen)"}
Ägare: ${data.agare || "(okänd)"}
Enhet: ${data.enhet || "(okänd)"}

Kopplat målområde: ${data.malomrade ? `${data.malomrade.titel}${data.malomrade.beskrivning ? ` – ${data.malomrade.beskrivning}` : ""}` : "(saknas – detta är en brist)"}
Kopplat affärsmål: ${data.affarsmal ? `${data.affarsmal.titel}${data.affarsmal.beskrivning ? ` – ${data.affarsmal.beskrivning}` : ""}` : "(saknas – detta är en brist)"}

Nyckeltal:
${mattList}

Aktiviteter:
${aktList}

Ge strateggruppen ett skarpt bedömningsunderlag.`;

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("AI-tjänsten är tillfälligt överbelastad – försök igen om en stund.");
      if (res.status === 402) throw new Error("AI-krediten är slut. Fyll på i inställningarna.");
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
    return AiGranskningResponse.parse(parsed);
  });
