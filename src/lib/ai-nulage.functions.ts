import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  enhetNamn: z.string(),
  typ: z.enum(["nulage", "onskat"]),
  underlag: z
    .array(z.object({ fraga: z.string(), svar: z.array(z.string()) }))
    .min(1),
});

const SYSTEM = `Du är en erfaren verksamhetsutvecklare på Exempelbolaget (Organisationen).
Du får anonyma inspel från ett team på en planeringsdag, grupperade per fråga.
Din uppgift är att väva ihop dem till en sammanhållen beskrivande text på svenska.

Regler:
- Skriv i vi-form, som teamets egen text.
- Bygg ENDAST på inspelen. Hitta inte på siffror, orsaker eller åtgärder.
- Väg samman det som flera säger, men låt också enstaka röster finnas kvar.
- Inga namn, ingen värdering av enskilda personer, inga långa tankstreck.
- 2-4 korta stycken. Föreslå inga mål eller lösningar.
- För önskat läge: underlaget består av önskat tillstånd när året är slut, hur teamet vet att de lyckats, och hur det märks för dem de finns till för. Låt delen om hur ni vet att ni lyckats få ett eget tydligt stycke, eftersom den blir uppslag till nyckeltal när målen formuleras.
- Svara ENDAST med enkel HTML: <p>-stycken, eventuellt en <ul> med <li>. Ingen rubrik, ingen text före eller efter.`;

/** Sammanställer teamets anonyma inspel till en löpande nulägestext. */
export const aiSammanstallInspel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env["AI_API_KEY"];
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const rubrik =
      data.typ === "nulage"
        ? `Beskriv nuläget för ${data.enhetNamn}, så som teamet ser det idag.`
        : `Beskriv det önskade läget för ${data.enhetNamn} när året är slut, så som teamet uttrycker det.`;

    const underlag = data.underlag
      .filter((u) => u.svar.length > 0)
      .map((u) => `${u.fraga}\n${u.svar.map((s) => `- ${s}`).join("\n")}`)
      .join("\n\n");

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
        input: [
          { role: "system", content: [{ type: "input_text", text: SYSTEM }] },
          {
            role: "user",
            content: [{ type: "input_text", text: `${rubrik}\n\nInspel:\n${underlag}` }],
          },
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

    const rensad = text.trim().replace(/^```(?:html)?/i, "").replace(/```$/, "").trim();
    if (!rensad) throw new Error("AI hann inte ge något svar, försök igen.");
    return { text: rensad };
  });
