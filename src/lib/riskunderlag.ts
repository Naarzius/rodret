/**
 * Avgör om en risk är beskriven tillräckligt för att Rodret ska kunna ge AI-stöd.
 * Kräver riktiga ord i "Vad kan hända?" och totalt minst några meningsfulla ord.
 */
const PLATSHALLARE = new Set(["test", "testar", "testa", "tesst", "tset", "asd", "asdf", "abc", "xxx", "x", "hej", "lorem", "ipsum", "bla", "blabla", "-", "..."]);

function ord(s: string): string[] {
  return s.toLowerCase().replace(/<[^>]*>/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !PLATSHALLARE.has(w));
}

export const RISK_UNDERLAG_TEXT = "Beskriv risken lite mer först, så kan Rodret hjälpa till. Skriv med egna ord vad som kan hända, varför och vad följden blir.";

export function riskTillrackligtBeskriven(r: { titel?: string; beskrivning: string; orsak?: string; konsekvens?: string }): boolean {
  const vad = ord(r.beskrivning);
  const alla = [...ord(r.titel ?? ""), ...vad, ...ord(r.orsak ?? ""), ...ord(r.konsekvens ?? "")];
  return vad.length >= 3 && alla.length >= 8;
}
