import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  rubrik: z.string(),
  kontext: z.string().min(1),
});

export type AiSammanfattningResult = {
  sammanfattning: string;
  styrkor: string[];
  risker: string[];
  rekommendationer: string[];
};

const SYSTEM = `Du är en erfaren verksamhetsanalytiker på Exempelbolaget (Organisationen).
Din uppgift är att sammanfatta hur det går för en enhet, avdelning eller för hela förvaltningen
utifrån de mål, aktiviteter, trafikljus-status, kommentarer och ekonomikommentarer som chefer har registrerat.

Skriv KORT, konkret och professionellt på svenska. Undvik plattityder. Peka på det faktiska läget.

Svara ENDAST med giltig JSON i exakt detta format – ingen text före eller efter:
{
  "sammanfattning": "3-5 meningar som ger en samlad bild av läget",
  "styrkor": ["max 4 punkter"],
  "risker": ["max 4 punkter — sådant som är rött, försenat eller oroande"],
  "rekommendationer": ["max 4 konkreta åtgärder eller frågor att ta upp med VD/chef"]
}`;

export const aiSammanfattaLage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const userContent = `Sammanfatta läget för: ${data.rubrik}

Underlag:
${data.kontext}`;

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const t = await res.text();
      if (res.status === 429) throw new Error("AI är hårt belastad just nu — försök igen om en stund.");
      if (res.status === 402) throw new Error("AI-krediter tog slut. Fyll på i arbetsytans faktureringsinställningar.");
      throw new Error(aiFelmeddelande(res.status));
    }

    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content ?? "{}";
    let parsed: AiSammanfattningResult;
    try {
      const raw = JSON.parse(content);
      parsed = {
        sammanfattning: String(raw.sammanfattning ?? ""),
        styrkor: Array.isArray(raw.styrkor) ? raw.styrkor.map(String) : [],
        risker: Array.isArray(raw.risker) ? raw.risker.map(String) : [],
        rekommendationer: Array.isArray(raw.rekommendationer)
          ? raw.rekommendationer.map(String)
          : [],
      };
    } catch {
      throw new Error("AI-svaret gick inte att tolka som JSON");
    }
    return parsed;
  });
