import { z } from "zod";

/** AI:s förslag per mål. Browser-säkert. */
export const HbAiSchema = z.object({
  bedomningar: z.array(z.object({
    mal_id: z.string(),
    har_hallbarhet: z.boolean(),
    omrade_id: z.string().nullable(),
    motivering: z.string(),
    citat: z.string(),
  })),
});
export type HbAi = z.infer<typeof HbAiSchema>;

export const rensaText = (s: string | null | undefined) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** Behåll bara förslag på kända mål och områden. Ett Ja kräver ett område och ett ordagrant citat ur målets egen text. */
export function verifieraForslag(r: HbAi, mal: { id: string; text: string }[], omradeIds: string[]) {
  const texter = new Map(mal.map((m) => [m.id, rensaText(m.text)]));
  return r.bedomningar.filter((b) => {
    const t = texter.get(b.mal_id);
    if (t === undefined) return false;
    if (!b.har_hallbarhet) return true;
    const c = rensaText(b.citat);
    return !!b.omrade_id && omradeIds.includes(b.omrade_id) && c.length > 0 && t.includes(c);
  });
}

type Mal = { id: string; har_hallbarhet: boolean; hallbarhetsomrade_id: string | null; hallbarhetsomrade2_id: string | null };
type Bed = { mal_id: string; status: string; har_hallbarhet: boolean | null; hallbarhetsomrade_id: string | null };

/** Enhetens eget Ja gäller alltid. Annars räknas granskarnas godkända bedömning. Förslag och avvisade räknas aldrig. */
export function medGranskarbedomning<M extends Mal>(mal: M[], bed: Bed[]): (M & { hbKalla: "enhet" | "granskare" | null })[] {
  const g = new Map(bed.filter((b) => b.status === "godkand").map((b) => [b.mal_id, b]));
  return mal.map((m) => {
    if (m.har_hallbarhet) return { ...m, hbKalla: "enhet" as const };
    const b = g.get(m.id);
    if (b?.har_hallbarhet) return { ...m, har_hallbarhet: true, hallbarhetsomrade_id: b.hallbarhetsomrade_id, hallbarhetsomrade2_id: null, hbKalla: "granskare" as const };
    return { ...m, hbKalla: null };
  });
}

/** Krav innan ett mål skickas in: aktivt svar, och vid Ja ett valt område. Null = ok. */
export function hallbarhetInskickHinder(m: { hallbarhet_besvarad?: boolean | null; har_hallbarhet?: boolean | null; hallbarhetsomrade_id?: string | null; hallbarhetsomrade2_id?: string | null }): string | null {
  if (!m.hallbarhet_besvarad) return "Svara Ja eller Nej på frågan om målet har ett hållbarhetsperspektiv.";
  if (m.har_hallbarhet && !m.hallbarhetsomrade_id && !m.hallbarhetsomrade2_id) return "Välj vilket hållbarhetsområde målet bidrar till.";
  return null;
}
