export type Period = "Budget" | "T1" | "T2" | "T3" | "Bokslut" | "Helar";
export type Trafikljus = "gron" | "gul" | "rod" | "ingen";
export type AktivitetStatus = "ej_pabörjad" | "pagaende" | "klar" | "pausad";

export const PERIODER: Period[] = ["Budget", "T1", "T2", "T3", "Bokslut"];

export const PERIOD_LABEL: Record<Period, string> = {
  Budget: "Planera verksamheten (mål & budget)",
  T1: "Prognos T1",
  T2: "Prognos T2",
  T3: "Prognos T3",
  Bokslut: "Bokslut",
  Helar: "Helår",
};

export const PERIOD_SHORT: Record<Period, string> = {
  Budget: "Planera verksamheten",
  T1: "T1",
  T2: "T2",
  T3: "T3",
  Bokslut: "Bokslut",
  Helar: "Helår",
};

export const TRAFIKLJUS_LABEL: Record<Trafikljus, string> = {
  gron: "På väg mot mål",
  gul: "Osäkert läge",
  rod: "Riskerar att inte nås",
  ingen: "Ej rapporterat",
};

export const AKTIVITET_LABEL: Record<AktivitetStatus, string> = {
  ej_pabörjad: "Ej påbörjad",
  pagaende: "Pågående",
  klar: "Klar",
  pausad: "Pausad",
};

export const AR_ALTERNATIV = [2025, 2026, 2027] as const;
