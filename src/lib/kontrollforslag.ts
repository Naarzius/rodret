import { z } from "zod";

export const FREKVENSER = ["lopande", "manadsvis", "kvartalsvis", "halvar", "arsvis", "engang"] as const;

export const KontrollforslagSchema = z.object({
  forslag: z.array(z.object({
    namn: z.string(),
    beskrivning: z.string(),
    metod: z.string(),
    frekvens: z.enum(FREKVENSER),
    motivering: z.string(),
  })),
});
export type Kontrollforslag = z.infer<typeof KontrollforslagSchema>["forslag"][number];

export const KontrollforslagInput = z.object({
  enhetId: z.string().uuid(),
  titel: z.string().max(500),
  riskomrade: z.string().max(300).optional(),
  beskrivning: z.string().max(8000),
  orsak: z.string().max(8000),
  konsekvens: z.string().max(8000),
  sannolikhet: z.number().int().min(1).max(4).nullable(),
  konsekvensVarde: z.number().int().min(1).max(4).nullable(),
});
export type KontrollforslagIndata = z.infer<typeof KontrollforslagInput>;

/** Rensa förslag: tomma namn bort, max 6, aldrig någon ansvarig. */
export function rensaKontrollforslag(f: Kontrollforslag[]): Kontrollforslag[] {
  return f
    .map((x) => ({ ...x, namn: x.namn.trim(), beskrivning: x.beskrivning.trim(), metod: x.metod.trim(), motivering: x.motivering.trim() }))
    .filter((x) => x.namn.length > 0)
    .slice(0, 6);
}
