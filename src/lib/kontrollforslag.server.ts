import { Output } from "ai";
import { createResponsesCall } from "./enhetsreview/responses.server.ts";
import { KontrollforslagSchema, rensaKontrollforslag, type KontrollforslagIndata } from "./kontrollforslag";

const INSTRUKTION = `Du hjälper en chef på Exempelbolaget (Organisationen) att föreslå kontrollmoment för en risk i internkontrollen.
Utgå bara från riskens titel, område, beskrivning, orsak, följd och värdering. Hitta inte på fakta om verksamheten.
Föreslå 3-5 konkreta, genomförbara kontrollmoment som visar om risken hanteras, i första hand riktade mot orsaken.
För varje förslag: namn (kort, t.ex. "Stickprov på attesterade fakturor"), beskrivning (vad som granskas och vad kontrollen ska säkerställa), metod (hur kontrollen görs steg för steg, inklusive urval), frekvens (lopande, manadsvis, kvartalsvis, halvar, arsvis eller engang) och motivering (en mening om varför den passar risken).
Skriv på enkel svenska utan långa tankstreck. Föreslå aldrig någon ansvarig person eller roll.`;

export async function taFramKontrollforslag(indata: KontrollforslagIndata, request: Request) {
  const apiKey = process.env["AI_API_KEY"];
  if (!apiKey) throw new Error("AI-stödet är inte konfigurerat.");
  let safeError: string | null = null;
  const { result } = createResponsesCall(
    request,
    { apiKey, baseURL: "https://example.invalid/v1", model: "openai/gpt-6-astra" },
    [{ role: "user", content: JSON.stringify({ ...indata, enhetId: undefined }) }],
    INSTRUKTION,
    Output.object({ schema: KontrollforslagSchema }),
    async (response) => {
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      safeError = body?.message ?? body?.error?.message ?? `AI-tjänsten svarade med ${response.status}. Inga förslag har tagits fram.`;
    },
  );
  try {
    const out = KontrollforslagSchema.parse(await result.output);
    return rensaKontrollforslag(out.forslag);
  } catch {
    throw new Error(safeError ?? "Förslagen kunde inte tas fram. Prova igen om en stund.");
  }
}
