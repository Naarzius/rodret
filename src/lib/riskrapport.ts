/** Riskrapporter för internkontrollen: samlad riskrapport och tillsynsplan till styrelsen. */
import type { Kontrollmoment, Risk } from "./internkontroll";
import { IKP_STATUS_LABEL, type IkpStatus } from "./ikp-beredning";

export type RiskrapportTyp = "samlad" | "tillsynsplan";

export const RISKRAPPORT_LABEL: Record<RiskrapportTyp, string> = {
  samlad: "Samlad riskrapport",
  tillsynsplan: "Tillsynsplan till styrelsen",
};

/** Samlad rapport tar med alla risker; tillsynsplanen bara risker beslutade till planen. */
export function riskerForRapport(typ: RiskrapportTyp, risker: Risk[]): Risk[] {
  const urval = typ === "tillsynsplan" ? risker.filter((r) => r.ikp_status === "i_planen") : [...risker];
  return urval.sort((a, b) => riskvardeAv(b) - riskvardeAv(a) || a.titel.localeCompare(b.titel, "sv"));
}

export function riskvardeAv(r: Pick<Risk, "sannolikhet" | "konsekvens">): number {
  return r.sannolikhet && r.konsekvens ? r.sannolikhet * r.konsekvens : 0;
}

/** Status i samlad rapport; äldre "foreslagen" och "ej_foreslagen" räknas som samma läge. */
export function rapportStatus(s: IkpStatus): string {
  return IKP_STATUS_LABEL[s] ?? s;
}

export function statusSammanstallning(risker: Risk[]): { etikett: string; antal: number }[] {
  const m = new Map<string, number>();
  for (const r of risker) {
    const e = rapportStatus(r.ikp_status);
    m.set(e, (m.get(e) ?? 0) + 1);
  }
  return [...m.entries()].map(([etikett, antal]) => ({ etikett, antal }));
}

export function beslutstext(r: Risk): string {
  if (r.ikp_status !== "i_planen" && r.ikp_status !== "pa_enheten") return "Inget beslut ännu";
  const vem = r.ikp_beslutskalla === "ledningsgruppen" ? "Ledningsgruppen" : r.ikp_beslutskalla === "internkontrollansvarig" ? "Internkontrollansvarig" : "Beslutsfattare saknas";
  return `${vem}${r.ikp_beslutsdatum ? `, ${r.ikp_beslutsdatum}` : ", datum saknas"}`;
}

export function kontrollerForRisk(risk: Risk, km: Kontrollmoment[]): Kontrollmoment[] {
  return km.filter((k) => k.risk_id === risk.id && k.status !== "avslutad");
}

export function riskrapportFilnamn(typ: RiskrapportTyp, ar: number, omfattning: string) {
  const s = (t: string) => t.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return `${s(RISKRAPPORT_LABEL[typ])}-${ar}-${s(omfattning)}.docx`;
}
