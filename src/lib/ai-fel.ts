/** Lugnt, begripligt meddelande när AI-stödet inte svarar. Visar aldrig tekniska detaljer. */
export function aiFelmeddelande(status: number): string {
  if (status === 402 || status === 403 || status === 429) {
    return "AI-hjälpen är tillfälligt otillgänglig. Ert arbete är sparat – skriv gärna vidare själva så länge.";
  }
  return "AI-hjälpen svarade inte just nu. Ert arbete är sparat – prova igen om en stund eller skriv vidare själva.";
}
