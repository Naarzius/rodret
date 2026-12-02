import type { Period } from "@/lib/types";
import type { DeadlineTyp, PeriodDeadline } from "@/lib/deadlines";

export const RESPIT_DAGAR = 14;

const TYP_TILL_PERIOD: Partial<Record<DeadlineTyp, Period>> = {
  budget: "Budget",
  prognos_t1: "T1",
  prognos_t2: "T2",
  prognos_t3: "T3",
  bokslut: "Bokslut",
};

export type AktuellPeriod = {
  period: Period;
  ar: number;
  /** Deadline som styr perioden, om någon finns registrerad. */
  deadline: PeriodDeadline | null;
  kalla: "deadline" | "kalender";
};

/** Kalenderfallback när inga deadlines är registrerade. */
export function periodFranKalender(now = new Date()): { period: Period; ar: number } {
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  if (m <= 2) return { period: "Bokslut", ar: y - 1 };
  if (m <= 4) return { period: "T1", ar: y };
  if (m <= 8) return { period: "T2", ar: y };
  if (m <= 10) return { period: "T3", ar: y };
  return { period: "Budget", ar: y + 1 };
}

/**
 * Aktiv period = första deadline (kronologiskt) som ännu inte passerat med mer
 * än RESPIT_DAGAR dagar. Har alla passerat används den senaste deadlinen.
 */
export function aktuellPeriod(
  deadlines: PeriodDeadline[],
  now = new Date(),
): AktuellPeriod {
  const relevanta = deadlines
    .filter((d) => TYP_TILL_PERIOD[d.typ])
    .sort((a, b) => `${a.ar}${a.deadline}`.localeCompare(`${b.ar}${b.deadline}`));

  if (relevanta.length === 0) {
    return { ...periodFranKalender(now), deadline: null, kalla: "kalender" };
  }

  const grans = (d: PeriodDeadline) =>
    new Date(d.deadline + "T23:59:59").getTime() + RESPIT_DAGAR * 86400000;

  const aktiv = relevanta.find((d) => grans(d) >= now.getTime()) ?? relevanta[relevanta.length - 1];

  return {
    period: TYP_TILL_PERIOD[aktiv.typ] as Period,
    ar: aktiv.ar,
    deadline: aktiv,
    kalla: "deadline",
  };
}
