import { z } from "zod";

export const BidragSchema = z.object({ forslag: z.string(), forklaring: z.string(), citat: z.string(), tydligKoppling: z.boolean() });
export type BidragResult = { forslag: string; forklaring: string; omradeId?: string | null };
export const PerspektivSchema = BidragSchema.extend({ omradeId: z.string().nullable() });
export type BidragUtkast = { titel: string; beskrivning: string; aktiviteter: { titel: string; beskrivning: string }[] };

export function granskaBidrag(result: z.infer<typeof BidragSchema>, kallor: string[]): BidragResult {
  const citat = result.citat.trim();
  if (!result.tydligKoppling || !result.forslag.trim()) return { forslag: "", forklaring: result.forklaring.trim() || "Beskriv tydligare vad ni vill förändra och hur det hänger ihop med området." };
  if (!citat || !kallor.some((text) => text.includes(citat))) return { forslag: "", forklaring: "Förslaget kunde inte förankras i målets underlag. Förtydliga målet eller aktiviteterna och be om ett nytt förslag." };
  return { forslag: result.forslag.trim(), forklaring: result.forklaring.trim() };
}

export function granskaPerspektiv(result: z.infer<typeof PerspektivSchema>, kallor: string[], omradeIds: string[]): BidragResult {
  if (!result.tydligKoppling) return { forslag: "", forklaring: result.forklaring.trim() || "Ingen tydlig hållbarhetskoppling syns i underlaget.", omradeId: null };
  if (!result.omradeId || !omradeIds.includes(result.omradeId)) return { forslag: "", forklaring: "Utlåtandet kunde inte kopplas till ett tillgängligt hållbarhetsområde. Ditt val är oförändrat.", omradeId: null };
  const granskat = granskaBidrag(result, kallor);
  return { ...granskat, omradeId: granskat.forslag ? result.omradeId : null };
}