import { z } from "zod";

// Exakta siffror för målens helhetsbild. Räknas direkt ur Rodret, aldrig av AI.
// Bara huvudkopplingen (affarsplansmal_id) räknas, så att inget mål räknas två gånger.
export type HelhetMal = { id: string; enhet_id: string; status: string; affarsplansmal_id: string | null; har_hallbarhet: boolean; hallbarhetsomrade_id: string | null; hallbarhetsomrade2_id: string | null };
export type HelhetAffarsmal = { id: string; titel: string; malomrade_id: string | null };
export type HelhetOmrade = { id: string; titel: string };

export function raknaHelhet(mal: HelhetMal[], affarsmal: HelhetAffarsmal[], omraden: HelhetOmrade[], hallbarhet: HelhetOmrade[]) {
  const perAffarsmal = affarsmal.map((a) => {
    const m = mal.filter((x) => x.affarsplansmal_id === a.id);
    return { id: a.id, titel: a.titel, malomrade_id: a.malomrade_id, antal: m.length, enheter: new Set(m.map((x) => x.enhet_id)).size };
  });
  const omradeFor = new Map(affarsmal.map((a) => [a.id, a.malomrade_id]));
  const perOmrade = omraden.map((o) => ({ id: o.id, titel: o.titel, antal: mal.filter((x) => x.affarsplansmal_id && omradeFor.get(x.affarsplansmal_id) === o.id).length }));
  const medHallbarhet = mal.filter((m) => m.har_hallbarhet);
  const perHallbarhet = hallbarhet.map((h) => ({ id: h.id, titel: h.titel, antal: medHallbarhet.filter((m) => m.hallbarhetsomrade_id === h.id || m.hallbarhetsomrade2_id === h.id).length }));
  return {
    totalt: mal.length,
    utanAffarsmal: mal.filter((m) => !m.affarsplansmal_id).length,
    affarsmalUtanMal: perAffarsmal.filter((a) => a.antal === 0),
    perAffarsmal, perOmrade, perHallbarhet,
    andelHallbarhet: mal.length ? Math.round((medHallbarhet.length / mal.length) * 100) : 0,
    antalHallbarhet: medHallbarhet.length,
  };
}

const fynd = z.object({ text: z.string(), mal_ids: z.array(z.string()), citat: z.string() });
const del = z.object({ rubrik: z.string(), sammanfattning: z.string(), styrkor: z.array(fynd), luckor: z.array(fynd) });
const balans = z.object({ rubrik: z.string(), text: z.string(), niva: z.enum(["bra", "se_over", "obalans"]) });
export const HelhetAiSchema = z.object({
  lage: z.string(),
  sammanfattning: z.string(),
  balans: z.array(balans),
  rekommendationer: z.array(z.string()),
  affarsmal: z.array(del),
  hallbarhet: del,
  trygghet: del,
  overlapp: z.array(fynd),
  fragor_till_ledningen: z.array(z.string()),
  underlagsbegransningar: z.array(z.string()),
});
export type HelhetAi = z.infer<typeof HelhetAiSchema>;
export function giltigaHelhetsKallor(r: HelhetAi, malIds: string[], original: string): boolean {
  const alla = [...r.affarsmal, r.hallbarhet, r.trygghet].flatMap((d) => [...d.styrkor, ...d.luckor]).concat(r.overlapp);
  return alla.every((f) => f.citat.trim().length > 0 && original.includes(f.citat) && f.mal_ids.every((m) => malIds.includes(m)));
}

// Tar bort fynd vars citat eller mål-ID inte går att hitta i underlaget, så att bara verifierade påståenden visas.
export function behallVerifierade(r: HelhetAi, malIds: string[], original: string): { resultat: HelhetAi; borttagna: number } {
  let borttagna = 0;
  const ok = (f: { citat: string; mal_ids: string[] }) => {
    const g = f.citat.trim().length > 0 && original.includes(f.citat.trim()) && f.mal_ids.every((m) => malIds.includes(m));
    if (!g) borttagna++;
    return g;
  };
  const del = (d: HelhetAi["hallbarhet"]) => ({ ...d, styrkor: d.styrkor.filter(ok), luckor: d.luckor.filter(ok) });
  return { resultat: { ...r, affarsmal: r.affarsmal.map(del), hallbarhet: del(r.hallbarhet), trygghet: del(r.trygghet), overlapp: r.overlapp.filter(ok) }, borttagna };
}

// Gemensamma diagramfärger för sidan och exporterna (hex utan #).
export const OMRADE_HEX = ["CF0035", "1E6964", "D9904F", "4F6A9A", "6E9E5E"];
export function ljusare(hex: string, andel: number) {
  const n = parseInt(hex, 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * andel));
  return c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
