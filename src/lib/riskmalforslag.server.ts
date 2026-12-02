import { Output } from "ai";
import { createResponsesCall } from "./enhetsreview/responses.server.ts";
import { RiskmalforslagSchema, rensaRiskmalforslag, type RiskmalforslagIndata } from "./riskmalforslag";

const INSTRUKTION = `Du hjälper en chef på Exempelbolaget (Organisationen) att se vilka av enhetens verksamhetsmål en risk kan påverka.
Du får en risk och en lista med enhetens mål (id, titel, beskrivning). Föreslå bara mål där risken, om den inträffar, tydligt kan göra det svårare att nå målet. Hitta inte på kopplingar och använd bara id:n från listan.
Föreslå hellre få än många, högst 5. Om inget mål passar, returnera en tom lista och förklara kort i kommentar.
För varje förslag: malId och en mening i motivering om hur risken påverkar målet. Skriv enkel svenska utan långa tankstreck.`;

export async function taFramRiskmalforslag(
  indata: RiskmalforslagIndata,
  mal: { id: string; titel: string; beskrivning: string | null }[],
  request: Request,
) {
  const apiKey = process.env["AI_API_KEY"];
  if (!apiKey) throw new Error("AI-stödet är inte konfigurerat.");
  let safeError: string | null = null;
  const { result } = createResponsesCall(
    request,
    { apiKey, baseURL: "https://example.invalid/v1", model: "openai/gpt-6-astra" },
    [{ role: "user", content: JSON.stringify({ risk: { ...indata, enhetId: undefined, ar: undefined }, mal }) }],
    INSTRUKTION,
    Output.object({ schema: RiskmalforslagSchema }),
    async (response) => {
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      safeError = body?.message ?? body?.error?.message ?? `AI-tjänsten svarade med ${response.status}. Inga förslag har tagits fram.`;
    },
  );
  try {
    const out = RiskmalforslagSchema.parse(await result.output);
    return { forslag: rensaRiskmalforslag(out.forslag, mal.map((m) => m.id)), kommentar: out.kommentar };
  } catch {
    throw new Error(safeError ?? "Förslagen kunde inte tas fram. Prova igen om en stund.");
  }
}
