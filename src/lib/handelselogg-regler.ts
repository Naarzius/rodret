export const loggTyper: Record<string, string> = {
  verksamhetsmal: "Mål", aktivitet: "Aktivitet", matt: "Nyckeltal", mattvarde: "Mätvärde",
  planeringssession: "Målverkstad", planeringsforslag: "Målförslag", delomrade: "Delområde",
  enhet_behorighet: "Enhetsbehörighet", user_roles: "Systemroll", mal_ansvarig: "Målansvarig",
  affarsplan_grupp: "Målgranskare", period_oppning: "Periodöppning", period_las: "Periodlåsning",
};
export const loggHandelser: Record<string, string> = { INSERT: "Skapat", UPDATE: "Ändrat", DELETE: "Raderat" };
export type LoggFilter = { sok: string; person: string; enhet: string; typ: string; handelse: string; fran: string; till: string; sida: number };
export const tommaLoggFilter: LoggFilter = { sok: "", person: "", enhet: "", typ: "", handelse: "", fran: "", till: "", sida: 0 };
export const LOGG_SIDSTORLEK = 50;
export function loggDatumGranser(fran: string, till: string) {
  // Fixed Swedish calendar dates: UTC +/- 2 days bounds aren't needed; convert local dates
  // through Europe/Stockholm offsets, including winter/summer time.
  const midnight = (date: string) => {
    const utc = new Date(`${date}T00:00:00Z`);
    const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", hourCycle: "h23" }).formatToParts(utc);
    const hours = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
    return new Date(utc.getTime() - hours * 3600000).toISOString();
  };
  const next = till ? new Date(`${till}T12:00:00Z`) : null;
  next?.setUTCDate(next.getUTCDate() + 1);
  return { fran: fran ? midnight(fran) : undefined, till: next ? midnight(next.toISOString().slice(0, 10)) : undefined };
}
export function andradeLoggFalt(fore: Record<string, unknown> | null, efter: Record<string, unknown> | null) {
  return [...new Set([...Object.keys(fore ?? {}), ...Object.keys(efter ?? {})])]
    .filter((key) => key !== "id" && JSON.stringify(fore?.[key] ?? null) !== JSON.stringify(efter?.[key] ?? null));
}
export function loggVisningsHeaders(viewAsId: string | null): Record<string, string> {
  return viewAsId ? { "x-rodret-view-as": viewAsId } : {};
}