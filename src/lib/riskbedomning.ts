import { z } from "zod";
import { PLANGRANS_RISKVARDE } from "./internkontroll";

/** Gränsfall: riskvärde strax under gränsen (5–8) kräver en kort motivering. */
export function kraverMotivering(s: number | null, k: number | null): boolean {
  if (!s || !k) return false;
  const v = s * k;
  return v >= 5 && v <= PLANGRANS_RISKVARDE;
}

/** Chefens bedömning avviker tydligt från Rodrets: minst 2 steg isär, eller Rodret hamnar över gränsen när chefen inte gör det. */
export function avvikerFranAi(s: number | null, k: number | null, aiS: number | null, aiK: number | null): boolean {
  if (!s || !k || !aiS || !aiK) return false;
  if (Math.abs(s - aiS) >= 2 || Math.abs(k - aiK) >= 2) return true;
  return s * k <= PLANGRANS_RISKVARDE && aiS * aiK > PLANGRANS_RISKVARDE;
}

/** Ska risken stämmas av av internkontrollansvarig: under gränsen och antingen gränsfall eller avvikande mot Rodret. */
export function behoverAvstamning(s: number | null, k: number | null, aiS: number | null, aiK: number | null): boolean {
  if (!s || !k || s * k > PLANGRANS_RISKVARDE) return false;
  return kraverMotivering(s, k) || avvikerFranAi(s, k, aiS, aiK);
}

export const RiskbedomningSchema = z.object({
  sannolikhet: z.number().int().min(1).max(4),
  konsekvens: z.number().int().min(1).max(4),
  motivering: z.string(),
});
export type Riskbedomning = z.infer<typeof RiskbedomningSchema>;
