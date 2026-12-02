/**
 * Organisationens klimatkoppling, hämtad från Allmännyttans klimatinitiativ 2.0, Exempelstaden kommuns
 * klimatstrategi, avfallsplan, fordonsriktlinjer och Exempelprogrammet 2026.
 * Används som underlag när Rodret bedömer om ett verksamhetsmål har ett
 * hållbarhetsperspektiv, och som stöd i rummet under målverkstaden.
 */

export type Klimatomrade = {
  id: "energi" | "byggnation" | "hyresgast";
  namn: string;
  org_mal: string[];
  allmannyttan: string[];
  kommunen: string[];
  fragor: string[];
};

export const KLIMATOMRADEN: Klimatomrade[] = [];

/** Kompakt textunderlag till AI-prompten. */
export function klimatkopplingPrompttext(): string {
  return KLIMATOMRADEN.map(
    (o) =>
      `${o.namn}
Organisationens affärsmål med klimatkoppling: ${o.org_mal.join(" | ")}
Allmännyttans klimatinitiativ 2.0: ${o.allmannyttan.join(" | ")}
Exempelstaden kommuns krav: ${o.kommunen.join(" | ")}`,
  ).join("\n\n");
}

/** Frågorna teamet svarar på när de beskriver önskat läge. */
export const HALLBARHETSFRAGOR = [
  "Vad blir bättre för hyresgästen?",
  "Vad blir bättre för oss som jobbar här?",
  "Vad blir bättre för klimatet, resursanvändningen eller avfallet?",
  "Vad blir bättre för tryggheten, gemenskapen eller möjligheten att påverka?",
];
