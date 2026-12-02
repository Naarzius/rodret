import { plainTillRikText, rikTextTillPlain, saneraRikText } from "./rik-text";

export const BUDGET_FRAGOR = [
  { rubrik: "Vad budgeten bygger på", hjalp: "Vilka antaganden har ni gjort om bemanning, volymer, hyror eller priser?" },
  { rubrik: "Förändringar mot i år", hjalp: "Vad skiljer sig mest mot årets budget, och varför?" },
  { rubrik: "Satsningar kopplade till målen", hjalp: "Vilka prioriteringar och resurser behövs för att nå era verksamhetsmål?" },
  { rubrik: "Risker och osäkerheter", hjalp: "Vad kan påverka budgeten? Hur möter ni det?" },
] as const;

export const BUDGET_MALL = BUDGET_FRAGOR.map((f, i) => `<h3>${i + 1}. ${f.rubrik}</h3><p><br /></p>`).join("");

/** Rubriker utan eget innehåll är inte en färdig budgetkommentar. */
export function harBudgetInnehall(text: string | null | undefined): boolean {
  const rubriker = new Set(BUDGET_FRAGOR.flatMap((f, i) => [f.rubrik, `${i + 1}. ${f.rubrik}`]));
  return rikTextTillPlain(text).split("\n").some((rad) => !!rad.trim() && !rubriker.has(rad.trim()));
}

/** Lägg bara till saknade rubriker; ersätt aldrig enhetens egen text. */
export function laggTillBudgetRubriker(text: string): string {
  const plain = rikTextTillPlain(text);
  const saknade = BUDGET_FRAGOR.flatMap((f, i) => plain.includes(f.rubrik) ? [] : [`<h3>${i + 1}. ${f.rubrik}</h3><p><br /></p>`]);
  return saneraRikText(plainTillRikText(text) + saknade.join(""));
}

export function budgetStatus(text: string | null | undefined, klar: string | null | undefined): "saknas" | "utkast" | "klar" {
  if (!harBudgetInnehall(text)) return "saknas";
  return klar ? "klar" : "utkast";
}