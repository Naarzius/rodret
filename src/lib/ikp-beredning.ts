/** Beredning av risker till internkontrollplanen. Ren logik, utan webbläsarberoenden. */
export type IkpStatus =
  | "ej_foreslagen"
  | "foreslagen"
  | "under_beredning"
  | "till_ledning"
  | "i_planen"
  | "pa_enheten";

export const IKP_STATUS_LABEL: Record<IkpStatus, string> = {
  ej_foreslagen: "Ny – väntar på bedömning",
  foreslagen: "Ny – väntar på bedömning",
  under_beredning: "Under beredning",
  till_ledning: "Förslag till ledningsgruppen – inget beslut",
  i_planen: "Beslutad i planen",
  pa_enheten: "Hanteras på enheten",
};

export const IKP_STATUS_KORT: Record<IkpStatus, string> = {
  ej_foreslagen: "Ny",
  foreslagen: "Ny",
  under_beredning: "Under beredning",
  till_ledning: "Till ledningsgruppen",
  i_planen: "I planen",
  pa_enheten: "På enheten",
};


/** Steg internkontrollansvarig kan flytta ett förslag till, i ordning. */
export const IKP_BEREDNING_STEG: Exclude<IkpStatus, "ej_foreslagen">[] = [
  "foreslagen",
  "under_beredning",
  "till_ledning",
  "i_planen",
  "pa_enheten",
];

export function arIkpBeslutad(s: IkpStatus) {
  return s === "i_planen" || s === "pa_enheten";
}

/** Äldre beredningsrader ingår i samma arbetslista som nya risker. */
export const IKP_ARBETSLISTOR: { key: string; label: string; statusar: IkpStatus[] }[] = [
  { key: "nya", label: "Att bedöma", statusar: ["foreslagen", "ej_foreslagen", "under_beredning"] },
  { key: "ledning", label: "Förslag till ledningsgruppen", statusar: ["till_ledning"] },
  { key: "beslutade", label: "Beslutade", statusar: ["i_planen", "pa_enheten"] },
];

/** Bara internkontrollansvarig (eller admin) ändrar vägen till planen; enheten registrerar bara. */
export function kanAndraIkp(arBeredare: boolean) {
  return arBeredare;
}

export type IkpBeslutskalla = "internkontrollansvarig" | "ledningsgruppen";

export function valideraIkpBeslut(status: IkpStatus, kalla: IkpBeslutskalla, datum: string, motivering: string, idag: string) {
  if (kalla === "ledningsgruppen" && status !== "till_ledning") return "Risken ska först ingå i förslaget till ledningsgruppen.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || datum > idag) return "Ange ett beslutsdatum som inte ligger i framtiden.";
  if (!motivering.trim()) return "Skriv en beslutsmotivering.";
  return null;
}
