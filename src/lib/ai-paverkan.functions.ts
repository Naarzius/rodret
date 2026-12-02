import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  malTitel: z.string().min(1),
  malText: z.string().default(""),
  indikatorer: z.string().default(""),
  motivering: z.string().min(1),
  nulage: z.string().default(""),
  onskatLage: z.string().default(""),
});

const SYSTEM = `Du är en erfaren verksamhetsutvecklare på Exempelbolaget (Organisationen).
Ett team har valt bort ett av Organisationen:s affärsmål med motiveringen att det inte är deras.
Din uppgift är att pröva den slutsatsen, inte att övertala.

Regler:
- Skriv på svenska, du-tilltal, korta meningar.
- Utgå ENDAST från texterna du får. Hitta inte på siffror, system eller personer.
- Om motiveringen håller: säg det rakt och kort, utan att leta invändningar.
- Om ni kan bidra indirekt: peka på exakt vad i deras egen beskrivning som pekar dit.
- Två följdfrågor, konkreta och kopplade till deras verksamhet, inte allmänna.
- Inga långa tankstreck, inga personnamn.`;

const Utdata = z.object({
  bedomning: z.enum(["haller", "tveksam"]),
  svar: z.string(),
  foljdfragor: z.array(z.string()),
});

export type PaverkanProvning = z.infer<typeof Utdata>;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["bedomning", "svar", "foljdfragor"],
  properties: {
    bedomning: { type: "string", enum: ["haller", "tveksam"] },
    svar: { type: "string", description: "Två till fyra meningar." },
    foljdfragor: { type: "array", items: { type: "string" } },
  },
} as const;

/** Prövar ett teams motivering till att ett affärsmål inte är deras. */
export const aiProvaPaverkan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env["AI_API_KEY"];
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const fraga = `Affärsmål: ${data.malTitel}

Text i affärsplanen:
${data.malText || "(saknas)"}

Indikatorer:
${data.indikatorer || "(saknas)"}

Teamets nuläge:
${data.nulage || "(inte beskrivet)"}

Teamets önskade läge:
${data.onskatLage || "(inte beskrivet)"}

Teamets motivering till att målet inte är deras:
${data.motivering}

Pröva motiveringen. Svara som json.`;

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
          format: { type: "json_schema", name: "paverkan", strict: true, schema: SCHEMA },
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
