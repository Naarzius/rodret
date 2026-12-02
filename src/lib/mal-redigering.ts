/** Status never grants access: callers must also check unit/subarea permission. */
export function kanAndraMal(_status: string, avslutad: boolean, harRatt: boolean): boolean {
  return harRatt && !avslutad;
}

export function inskickningsPatch(status: string, skickaIn: boolean, tid: string): { status?: "inskickad"; inskickad_at?: string } {
  return skickaIn && status !== "inskickad" && status !== "godkand" ? { status: "inskickad", inskickad_at: tid } : {};
}

export function nyaMalAndringar<T extends { created_at: string; falt: string | null }>(rader: T[], efter: string | null): T[] {
  if (!efter) return [];
  return rader.filter((r) => r.falt !== null && r.falt !== "status" && Date.parse(r.created_at) > Date.parse(efter));
}