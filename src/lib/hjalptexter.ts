// Hjälptexter som visas bakom i-symbolen vid sidrubriken. Nyckel = sökvägens början.
export type Hjalptext = { vad: string; steg: string[]; braAttVeta?: string; film?: number };

export const HJALPTEXTER: Record<string, Hjalptext> = {
  framtidsbild: {
    film: 534,
    vad: "Framtidsbilden beskriver hur er verksamhet ser ut 2028. Målen ni sätter är vägen dit.",
    steg: [
      "Tryck \"Skriv framtidsbilden\".",
      "Skriv som om ni redan är där: vad har ni uppnått, och hur märks det?",
      "Spara. Texten följer med till nästa år och kan tas med i rapporten.",
    ],
    braAttVeta: "Bara de som får redigera mål på enheten kan ändra texten.",
  },
  "/mal/ny": {
    film: 413,
    vad: "Här registrerar du ett nytt verksamhetsmål för din enhet.",
    steg: [
      "Välj vilken enhet målet gäller och vilket affärsmål det bidrar till.",
      "Skriv målet kort och tydligt, gärna så att det går att mäta.",
      "Lägg till nyckeltal och aktiviteter, eller hoppa över och gör det senare.",
      "Spara. Målet syns sedan i Planera verksamheten.",
    ],
    braAttVeta: "Hellre tre bra mål än tio halvbra. Du kan be Rodret om feedback innan du sparar.",
  },
  "/mal/redigera": {
    vad: "Här ändrar du ett befintligt verksamhetsmål.",
    steg: ["Gör dina ändringar i fälten.", "Tryck Spara."],
    braAttVeta: "Är perioden låst går det inte att ändra. Kontakta en administratör om något måste rättas.",
  },
  "/mal": {
    film: 413,
    vad: "Planera verksamheten samlar enhetens mål, aktiviteter och nyckeltal.",
    steg: [
      "Välj enhet under \"Vy för\" i menyn.",
      "Skriv eller uppdatera Framtidsbilden högst upp.",
      "Tryck \"Nytt verksamhetsmål\" för att lägga till ett mål.",
      "Klicka på ett mål för att se aktiviteter och nyckeltal.",
    ],
    braAttVeta: "Chefer ser alla enheters mål. Medarbetare ser sin egen enhet.",
  },
  "/uppfoljningar": {
    film: 633,
    vad: "Här följer ni upp hur det går med målen under året.",
    steg: [
      "Välj period.",
      "Ange status för varje mål (grön, gul eller röd) och skriv en kort kommentar.",
      "Fyll i nya värden på nyckeltalen.",
      "Lämna in när allt är klart.",
    ],
    braAttVeta: "Efter deadline låses perioden. Bara en administratör kan låsa upp den.",
  },
  "/mitt-team": {
    film: 561,
    vad: "Här ser du vilka som är med i ditt team och vad de får göra.",
    steg: [
      "Tryck \"Lägg till ny person\".",
      "Sök på namnet. Finns personen inte i Rodret skriver du hela Organisationen-adressen.",
      "Välj Redigerare eller Läsare och tryck Spara i teamet.",
    ],
    braAttVeta: "Personen loggar in med sitt Microsoft-konto. Inget mejl skickas.",
  },
  "/do-board": {
    film: 561,
    vad: "Do-boarden är en att göra-lista med kort i kolumner.",
    steg: [
      "Välj board i listan: din egen eller teamets.",
      "Lägg till kort och dra dem mellan Att göra, Pågående och Klart.",
      "Under Deltagare ser du vilka som är med på en gemensam board.",
    ],
    braAttVeta: "Aktiviteter där du är ansvarig hamnar här automatiskt.",
  },
  "/malverkstan": {
    film: 80,
    vad: "Målverkstaden hjälper teamet att ta fram mål tillsammans, steg för steg.",
    steg: [
      "Starta en ny målverkstad för din enhet.",
      "Gå igenom stegen i ordning. Varje steg har en knapp \"Om steget\".",
      "Låt alla skanna QR-koden för att skriva egna svar.",
      "I sista steget förs målen över till Planera verksamheten.",
    ],
  },
  "/rapport": {
    vad: "Här tar du fram en rapport över enhetens mål och uppföljning.",
    steg: ["Välj enhet och period.", "Granska innehållet.", "Ladda ner eller dela rapporten."],
  },
  "/oversikt": {
    vad: "Översikten visar hur det går för alla mål på vald nivå.",
    steg: ["Välj nivå under \"Vy för\".", "Klicka på en ruta för att se målen bakom siffran."],
  },
  "/hallbarhet": {
    vad: "Här ser du hållbarhetsarbetet och nyckeltalen över tid.",
    steg: ["Välj område.", "Klicka på ett nyckeltal för att se utvecklingen och vad som görs."],
  },
  "/intern-kontroll": {
    vad: "Internkontrollen hjälper er hitta och hantera risker.",
    steg: ["Gör riskanalysen.", "Lägg till kontrollmoment och åtgärder.", "Följ upp under året."],
  },
  "/nyckeltal": {
    vad: "Här ser du ett nyckeltal och dess värden.",
    steg: ["Fyll i nya värden när det är dags.", "Följ utvecklingen i diagrammet."],
  },
  "/styrkedjan": {
    vad: "Styrkedjan visar hur målen hänger ihop, från affärsplan till enhet.",
    steg: ["Klicka dig nedåt för att se vilka mål som bidrar till vad."],
  },
  "/affarsplan": {
    vad: "Här finns Organisationen:s affärsplan med målområden och affärsmål.",
    steg: ["Välj år.", "Verksamhetsmålen kopplas till affärsmålen här."],
  },
  "/administration/anvandare": {
    vad: "Här hanterar du användare, chefer och behörigheter.",
    steg: [
      "Lägg till chef eller vice chef under \"Ansvarig chef per enhet\".",
      "Systemroller sätts med knappen Roller på personens rad.",
    ],
  },
};

export function hittaHjalptext(pathname: string): Hjalptext | null {
  const nycklar = Object.keys(HJALPTEXTER).sort((a, b) => b.length - a.length);
  const k = nycklar.find((n) => pathname === n || pathname.startsWith(n + "/") || pathname.startsWith(n + "."));
  return k ? HJALPTEXTER[k] : null;
}
