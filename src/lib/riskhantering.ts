export function riskensHanteringsniva(status: string): "plan" | "enhet" | "vantar" {
  if (status === "i_planen") return "plan";
  if (status === "pa_enheten") return "enhet";
  return "vantar";
}

export function riskensHantering(status: string) {
  const niva = riskensHanteringsniva(status);
  return { plan: "Ingår i internkontrollplanen", enhet: "Hanteras i enheten", vantar: "Väntar på beslut om internkontrollplanen" }[niva];
}

/** Uppföljningsluckor gäller bara planrisker; avslutade kontroller får stå kvar som dokumentation. */
export function planriskLuckor(status: string, kontroller: readonly { status: string; ansvarig: string | null; nasta_deadline: string | null }[]): string[] {
  if (riskensHanteringsniva(status) !== "plan") return [];
  if (kontroller.length === 0) return ["Saknar kontroll"];
  const pagaende = kontroller.filter((k) => k.status !== "avslutad");
  const luckor: string[] = [];
  if (pagaende.some((k) => !k.ansvarig?.trim())) luckor.push("Saknar kontrollansvarig");
  if (pagaende.some((k) => k.status === "aktiv" && !k.nasta_deadline)) luckor.push("Saknar nästa kontrolldatum");
  return luckor;
}

export function malForRisk<T extends { id: string; enhet_id: string; ar: number }>(mal: T[], enhetId: string, ar: number): T[] {
  return mal.filter((m) => m.enhet_id === enhetId && m.ar === ar);
}

export function valdaRiskMal(ids: string[], tillgangliga: { id: string }[]): string[] {
  const tillatna = new Set(tillgangliga.map((m) => m.id));
  return [...new Set(ids)].filter((id) => tillatna.has(id));
}