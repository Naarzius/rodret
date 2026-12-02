export type Mejlval = "standard" | "direkt" | "daglig" | "rodret";

export const MEJLVAL: { value: Mejlval; label: string }[] = [
  { value: "standard", label: "Rekommenderad fördelning" },
  { value: "direkt", label: "Direktmejl för personliga händelser" },
  { value: "daglig", label: "Daglig sammanfattning" },
  { value: "rodret", label: "Endast i Rodret" },
];

export function arMejlval(value: string): value is Mejlval {
  return MEJLVAL.some((option) => option.value === value);
}

export function notisLeverans(typ: string, val: Mejlval = "standard", titel = ""): "direkt" | "daglig" | "rodret" {
  if (val === "rodret") return "rodret";
  if (["mal_inskickad", "chef_svar", "risk_att_granska"].includes(typ) || val === "daglig") return "daglig";
  if (val === "direkt") return "direkt";
  if (["aktivitet_tilldelad", "uppgift_tilldelad", "mal_ansvarig", "mal_godkand", "mal_avvisad", "risk_ikp_beslut", "personlig_deadline", "nyckeltal_paminnelse", "deadline_paminnelse", "paminnelse_inlamning"].includes(typ)) return "direkt";
  if (["risk_andrad", "kontrollmoment_andrad", "matt_andrad", "do_kort_andrad"].includes(typ) && titel === "Du har fått ett ansvar") return "direkt";
  return "rodret";
}