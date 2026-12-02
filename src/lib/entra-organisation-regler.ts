export type EntraPerson = {
  id: string;
  displayName: string | null;
  mail: string | null;
  userPrincipalName: string | null;
  department: string | null;
  userType: string | null;
  accountEnabled: boolean | null;
};

export type EnhetsKandidat = { id: string; namn: string };

/** Candidates are for administrator review only; never an authorization decision. */
export function granskaEntraPerson(person: EntraPerson, enheter: EnhetsKandidat[]) {
  if (person.userType !== "Member") return { status: "utesluten" as const, anledning: "Inte ett internt medlemskonto", kandidatId: null };
  if (person.accountEnabled !== true) return { status: "utesluten" as const, anledning: "Kontot är avstängt eller status saknas", kandidatId: null };
  const epost = (person.mail || person.userPrincipalName || "").trim().toLowerCase();
  if (!epost.endsWith("@org.se")) return { status: "utesluten" as const, anledning: "Saknar Organisationen-adress", kandidatId: null };
  const avdelning = person.department?.trim().toLocaleLowerCase("sv") ?? "";
  if (!avdelning) return { status: "kontrollera" as const, anledning: "Enhetstillhörighet saknas", kandidatId: null };
  const kandidater = enheter.filter((e) => e.namn.trim().toLocaleLowerCase("sv") === avdelning);
  if (kandidater.length !== 1) return { status: "kontrollera" as const, anledning: kandidater.length ? "Flera enheter har samma namn" : "Ingen motsvarande enhet i Rodret", kandidatId: null };
  return { status: "kandidat" as const, anledning: "Namnet matchar – enhetens ID behöver bekräftas", kandidatId: kandidater[0]?.id ?? null };
}

export function graphOrganisationFel(status: number): string {
  if (status === 403) return "Microsoft nekar läsning av organisationen. Organisationen:s IT behöver godkänna User.Read.All (Application) med administrativt medgivande för Rodrets befintliga Microsoft-app.";
  if (status === 401) return "Microsoft godkände inte anslutningen. Organisationen:s IT behöver kontrollera appens inställningar.";
  if (status === 429) return "Microsoft begränsar hämtningen just nu. Försök igen senare.";
  return `Organisationsuppgifterna kunde inte hämtas från Microsoft (${status}). Ingen tillhörighet har ändrats.`;
}