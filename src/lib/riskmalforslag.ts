import { z } from "zod";

export const RiskmalforslagSchema = z.object({
  forslag: z.array(z.object({ malId: z.string(), motivering: z.string() })),
  kommentar: z.string(),
});
export type Riskmalforslag = z.infer<typeof RiskmalforslagSchema>["forslag"][number];

export const RiskmalforslagInput = z.object({
  enhetId: z.string().uuid(),
  ar: z.number().int(),
  titel: z.string().max(500),
  riskomrade: z.string().max(300).optional(),
  beskrivning: z.string().max(8000),
  orsak: z.string().max(8000),
  konsekvens: z.string().max(8000),
});
export type RiskmalforslagIndata = z.infer<typeof RiskmalforslagInput>;

/** Behåll bara förslag på mål som faktiskt finns i listan, utan dubbletter, max 5. */
export function rensaRiskmalforslag(f: Riskmalforslag[], tillatna: string[]): Riskmalforslag[] {
  const ok = new Set(tillatna);
  const sedda = new Set<string>();
  return f
    .filter((x) => ok.has(x.malId) && !sedda.has(x.malId) && sedda.add(x.malId))
    .map((x) => ({ malId: x.malId, motivering: x.motivering.replace(/\u2014/g, "-").trim() }))
    .slice(0, 5);
}
