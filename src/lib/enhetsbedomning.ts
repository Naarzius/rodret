import { z } from "zod";

export const PERSPEKTIV = [
  { id: "affarsplan", titel: "Affärsplan och affärsmål", fraga: "Hur bidrar målen till enhetens uppdrag och affärsplanen? Finns överlapp eller viktiga luckor?" },
  { id: "hallbarhet", titel: "Hållbarhet", fraga: "Hur bidrar målen till hållbarhet? Är bidraget konkret och finns perspektiv som behöver förtydligas?" },
  { id: "uppfoljning", titel: "Resultat och uppföljning", fraga: "Beskriver målen önskade resultat? Kan nyckeltal och aktiviteter visa om målen nås?" },
] as const;
export type PerspektivId = typeof PERSPEKTIV[number]["id"];
export type Bedomningar = Record<PerspektivId, string>;
export function lasBedomningar(value: unknown): Bedomningar {
  const v = z.object({ affarsplan: z.string(), hallbarhet: z.string(), uppfoljning: z.string() }).safeParse(value);
  return v.success ? v.data : { affarsplan: "", hallbarhet: "", uppfoljning: "" };
}
const fynd = z.object({ text: z.string(), mal_ids: z.array(z.string()), citat: z.string() });
const perspektiv = z.object({ sammanfattning: z.string(), bidrag: z.array(fynd), att_diskutera: z.array(fynd), fragor: z.array(z.string()) });
export const EnhetsAiSchema = z.object({ sammanfattning: z.string(), affarsplan: perspektiv, hallbarhet: perspektiv, uppfoljning: perspektiv, underlagsbegransningar: z.array(z.string()) });
export type EnhetsAiResultat = z.infer<typeof EnhetsAiSchema>;
export function giltigaAiKallor(resultat: EnhetsAiResultat, malIds: string[], original: string): boolean {
  return PERSPEKTIV.every(({ id }) => [...resultat[id].bidrag, ...resultat[id].att_diskutera].every((f) => f.citat.trim().length > 0 && original.includes(f.citat) && f.mal_ids.every((m) => malIds.includes(m))));
}
export function sammanstallBedomning(b: Bedomningar) {
  return PERSPEKTIV.filter(({ id }) => b[id].trim()).map(({ id, titel }) => `${titel}\n${b[id].trim()}`).join("\n\n");
}