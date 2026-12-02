export type MalinnehallRad = { id: string; nyckeltal: number; aktiviteter: number };
export type MalinnehallFilter = "nyckeltal" | "aktiviteter" | "bada";

/** Every registered goal counts once, including drafts; averages include zeroes. */
export function raknaMalinnehall(rader: MalinnehallRad[]) {
  const totalt = rader.length;
  const utanNyckeltal = rader.filter((r) => r.nyckeltal === 0);
  const utanAktiviteter = rader.filter((r) => r.aktiviteter === 0);
  const medBada = rader.filter((r) => r.nyckeltal > 0 && r.aktiviteter > 0);
  const procent = (antal: number) => totalt ? Math.round(100 * antal / totalt) : 0;
  return {
    totalt,
    utanNyckeltal,
    utanAktiviteter,
    medBada,
    andelUtanNyckeltal: procent(utanNyckeltal.length),
    andelUtanAktiviteter: procent(utanAktiviteter.length),
    andelMedBada: procent(medBada.length),
    snittNyckeltal: totalt ? rader.reduce((summa, r) => summa + r.nyckeltal, 0) / totalt : 0,
    snittAktiviteter: totalt ? rader.reduce((summa, r) => summa + r.aktiviteter, 0) / totalt : 0,
  };
}