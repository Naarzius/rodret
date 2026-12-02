import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  rubrik: z.string(),
  kontext: z.string().min(1),
});

const SYSTEM = `Du sammanfattar en verksamhetsrapport för Exempelbolaget (Organisationen).

Skriv en KORT, träffsäker och koncis sammanfattning på svenska av hela rapportens innehåll,
så att en läsare snabbt får överblick: samlat läge för målen (trafikljus), ekonomin,
framtidsbilden och det viktigaste som sticker ut (bra eller oroande).

Krav:
- Max cirka 120 ord, 4-6 meningar i löpande text.
- Konkret och faktabaserad utifrån underlaget. Hitta inte på siffror.
- Inga rubriker, inga punktlistor, ingen inledande fras som "Sammanfattningsvis".

Svara ENDAST med giltig JSON: {"sammanfattning": "..."}`;

export const aiSammanfattaRapport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Rapport: ${data.rubrik}\n\nRapportens innehåll:\n${data.kontext.slice(0, 24000)}`,
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const t = await res.text();
      if (res.status === 429)
        throw new Error("AI är hårt belastad just nu — försök igen om en stund.");
      if (res.status === 402)
        throw new Error("AI-krediter tog slut. Fyll på i arbetsytans faktureringsinställningar.");
      throw new Error(aiFelmeddelande(res.status));
    }

    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content ?? "{}";
    try {
      const raw = JSON.parse(content) as { sammanfattning?: unknown };
      const text = String(raw.sammanfattning ?? "").trim();
      if (!text) throw new Error("tomt");
      return { sammanfattning: text };
    } catch {
      throw new Error("AI-svaret gick inte att tolka");
    }
  });
