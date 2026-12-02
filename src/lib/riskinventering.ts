// Delade texter och regler för riskinventeringen (webbläsarsäkra).

export function standardRubrik(ar: number): string {
  return `Dags att ta fram risker för ${ar}`;
}

export function formatSistaDag(sistaDag: string | null): string {
  if (!sistaDag) return "sista dagen som internkontrollansvarig meddelar";
  const d = new Date(`${sistaDag}T12:00:00`);
  return d.toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
}

export function standardMeddelande(ar: number, sistaDag: string | null): string {
  const sista = sistaDag
    ? `Registrera era risker senast ${formatSistaDag(sistaDag)}.`
    : "Registrera era risker så snart ni kan.";
  return [
    `Hej! Nu börjar arbetet med internkontrollen för ${ar}. Det börjar hos dig, eftersom du ser riskerna i din verksamhet bäst.`,
    "Fundera tillsammans med din grupp på vad som kan gå fel i er verksamhet. Det kan vara sådant som gör att ni inte klarar ert uppdrag, att lagar och regler inte följs, att pengar hamnar fel eller att någon fuskar.",
    "Registrera varje risk i Rodret. Du svarar på tre frågor: Vad kan hända? Varför? Vad blir följden? Ta med det du faktiskt ser som en risk. Sorteringen gör vi sen.",
    "Riskerna från årets internkontrollplan finns redan med, så dem behöver du inte registrera igen. Säg till om läget har ändrats för någon av dem.",
    `${sista} Ledningsgruppen föreslår sedan vilka som ska in i internkontrollplanen, och styrelsen fastställer den i februari.`,
  ].join("\n\n");
}

export type RiskinventeringStatus = "ej_paborjad" | "paborjad";

export function enhetStatus(antalRisker: number): RiskinventeringStatus {
  return antalRisker > 0 ? "paborjad" : "ej_paborjad";
}

/** Påminn igen får bara användas en gång per enhet och dygn (20 timmar). */
export function kanPaminnas(senast: string | null, nu: Date = new Date()): boolean {
  if (!senast) return true;
  return nu.getTime() - new Date(senast).getTime() > 20 * 3600_000;
}

/** Datum + tid från formulärfält till ISO-tid i lokal tid. */
export function tillIso(datum: string, tid: string): string | null {
  if (!datum) return null;
  const d = new Date(`${datum}T${tid || "08:00"}:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
