export type Indikator = { id: string; area: string; title: string; row: number; matches: { text: string; row: number; unmerged: boolean }[]; notes: { text: string; row: number }[] };
export const underlagsblad: { name: string; indicators: Indikator[] }[] = [];
export const omraden: string[] = [];
export function kallgrupper(_i: Indikator): string[] { return []; }
export function filtreraIndikatorer(indikatorer: Indikator[], omrade: string, sok: string) { const q = sok.toLocaleLowerCase("sv"); return indikatorer.filter(i => (omrade === "alla" || i.area === omrade) && i.title.toLocaleLowerCase("sv").includes(q)); }
