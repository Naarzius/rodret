import { Output } from "ai";
import { z } from "zod";
import { RISK_UNDERLAG_TEXT } from "./riskunderlag";
import { createResponsesCall } from "./enhetsreview/responses.server.ts";
import { KONSEKVENS_SKALA, SANNOLIKHET_SKALA } from "./internkontroll";
import { RiskbedomningSchema, type Riskbedomning } from "./riskbedomning";
import type { KontrollforslagIndata } from "./kontrollforslag";

const skala = (s: Record<number, { namn: string; beskrivning: string }>) =>
  [1, 2, 3, 4].map((n) => `${n} ${s[n]?.namn}: ${s[n]?.beskrivning}`).join("\n");

const INSTRUKTION = `Du gör en oberoende andra bedömning av en risk i organisationens (Organisationen) internkontroll.
Bedöm sannolikhet och konsekvens utifrån läget i dag, enbart utifrån riskens text. Hitta inte på fakta. Var ärlig, inte försiktig.
Sannolikhet:
${skala(SANNOLIKHET_SKALA)}
Konsekvens:
${skala(KONSEKVENS_SKALA)}
Motivering: två till tre korta meningar på enkel svenska som förklarar varför, utan långa tankstreck. Du får inte se chefens egen bedömning.
Om texten inte beskriver en verklig risk (till exempel testtext, enstaka ord eller nonsens), sätt tillrackligtUnderlag till false och gissa inte.`;

const AiSchema = RiskbedomningSchema.extend({ tillrackligtUnderlag: z.boolean() });

export async function taFramRiskbedomning(indata: KontrollforslagIndata, request: Request): Promise<Riskbedomning> {
  const apiKey = process.env["AI_API_KEY"];
  if (!apiKey) throw new Error("AI-stödet är inte konfigurerat.");
  let safeError: string | null = null;
  const { titel, riskomrade, beskrivning, orsak, konsekvens } = indata;
  const { result } = createResponsesCall(
    request,
    { apiKey, baseURL: "https://example.invalid/v1", model: "openai/gpt-6-astra" },
    [{ role: "user", content: JSON.stringify({ titel, riskomrade, beskrivning, orsak, foljd: konsekvens }) }],
    INSTRUKTION,
    Output.object({ schema: AiSchema }),
    async (response) => {
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      safeError = body?.message ?? body?.error?.message ?? `AI-tjänsten svarade med ${response.status}.`;
    },
  );
  try {
    const out = AiSchema.parse(await result.output);
    if (!out.tillrackligtUnderlag) safeError = RISK_UNDERLAG_TEXT;
    else return { sannolikhet: out.sannolikhet, konsekvens: out.konsekvens, motivering: out.motivering.trim() };
  } catch {
    /* faller vidare */
  }
  throw new Error(safeError ?? "Bedömningen kunde inte tas fram. Prova igen om en stund.");
}
