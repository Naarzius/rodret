import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hamtaOmradesunderlag, OMRADES_REGLER } from "@/lib/omradesunderlag.server";
import { hamtaStyrandeUnderlag, STYRANDE_REGLER } from "@/lib/styrande-underlag.server";
import { z } from "zod";

const Input = z.object({
  enhetNamn: z.string(),
  nulage: z.string().min(1),
  onskatLage: z.string().min(1),
});

const SYSTEM = `Du är en erfaren verksamhetsutvecklare på Exempelbolaget (Organisationen).
Du får ett teams beskrivning av sitt nuläge och sitt önskade läge om ett år.
Din uppgift är att föreslå konkreta aktiviteter och actions som tar teamet från nuläget till det önskade läget.

Regler:
- Skriv på svenska, i vi-form, som teamets egna förslag.
- Utgå ENDAST från texterna. Hitta inte på siffror, system eller personer som inte nämns.
- Varje förslag ska vara en konkret sak att göra, inte ett mål och inte en vision.
- Motivera kort vilken del av förflyttningen förslaget löser.
- Inga namn på personer, inga långa tankstreck.
- Mellan 5 och 8 förslag, sorterade så att det som ger störst effekt först.`;

const Forslag = z.object({
  titel: z.string(),
  varfor: z.string(),
  forsta_steg: z.string(),
  tidshorisont: z.enum(["snabbt", "termin", "langsiktigt"]),
});

const Utdata = z.object({
  sammanfattning: z.string(),
  forslag: z.array(Forslag),
});

export type ForflyttningsForslag = z.infer<typeof Forslag>;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sammanfattning", "forslag"],
  properties: {
    sammanfattning: {
      type: "string",
      description: "Två meningar om vad förflyttningen i huvudsak handlar om.",
    },
    forslag: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["titel", "varfor", "forsta_steg", "tidshorisont"],
        properties: {
          titel: { type: "string" },
          varfor: { type: "string" },
          forsta_steg: { type: "string" },
          tidshorisont: { type: "string", enum: ["snabbt", "termin", "langsiktigt"] },
        },
      },
    },
  },
} as const;

/** Föreslår aktiviteter som tar teamet från nuläget till önskat läge. */
export const aiForflyttningsforslag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const [styrande, omrade] = await Promise.all([
      hamtaStyrandeUnderlag(context.supabase),
      hamtaOmradesunderlag(context.supabase, { enhetNamn: data.enhetNamn }),
    ]);
    const apiKey = process.env["AI_API_KEY"];
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const fraga = `Enhet: ${data.enhetNamn}

Nuläge:
${data.nulage}

Önskat läge om ett år:
${data.onskatLage}

Föreslå aktiviteter och actions som tar oss dit. Svara som json.

${STYRANDE_REGLER}

UNDERLAG, STYRANDE DOKUMENT:
${styrande || "(inga inlästa)"}${omrade ? `\n\n${OMRADES_REGLER}\n\n${omrade}` : ""}`;

    const res = await fetch("https://example.invalid/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        reasoning: { effort: "low" },
        text: {
          format: {
            type: "json_schema",
            name: "forflyttning",
            strict: true,
            schema: SCHEMA,
          },
        },
        input: [
          { role: "system", content: [{ type: "input_text", text: SYSTEM }] },
          { role: "user", content: [{ type: "input_text", text: fraga }] },
        ],
      }),
    });

    if (!res.ok || !res.body) {
      const t = await res.text();
      if (res.status === 429)
        throw new Error("AI är hårt belastad just nu, försök igen om en stund.");
      if (res.status === 402)
        throw new Error("AI-krediter tog slut. Fyll på i arbetsytans faktureringsinställningar.");
      throw new Error(aiFelmeddelande(res.status));
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffert = "";
    let text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffert += decoder.decode(value, { stream: true });
      const rader = buffert.split("\n");
      buffert = rader.pop() ?? "";
      for (const rad of rader) {
        if (!rad.startsWith("data:")) continue;
        const nyttolast = rad.slice(5).trim();
        if (!nyttolast || nyttolast === "[DONE]") continue;
        try {
          const h = JSON.parse(nyttolast) as {
            type?: string;
            delta?: string;
            response?: { output_text?: string };
          };
          if (h.type === "response.output_text.delta" && typeof h.delta === "string") {
            text += h.delta;
          } else if (h.type === "response.completed" && h.response?.output_text) {
            if (!text) text = h.response.output_text;
          }
        } catch {
          // hoppa över rader som inte är JSON
        }
      }
    }

    const rensad = text
      .trim()
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();
    if (!rensad) throw new Error("AI hann inte ge något svar, försök igen.");

    try {
      return Utdata.parse(JSON.parse(rensad));
    } catch {
      throw new Error("AI svarade i fel format, försök igen.");
    }
  });
