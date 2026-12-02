// Internkontrollens årsprocess. Ändra texter och månader här.
export type IkStegId = "identifiera" | "bereda" | "planera" | "besluta" | "kontrollera" | "rapportera";
export type IkSteg = {
  id: IkStegId;
  nar: string;
  rubrik: string;
  vem: string;
  text: string;
  lank: "/intern-kontroll/risk/ny" | "/intern-kontroll/beredning" | "/intern-kontroll/foljupp" | "/intern-kontroll/koncern" | null;
  /** Kräver internkontrollansvarig (samma villkor som menyn). */
  kraverIkAnsvarig: boolean;
  /** Årshjulet: startmånad (0 = januari), antal månader och ring (0 = innerst). */
  hjul: { start: number; langd: number; ring: number };
};

export const IK_PROCESS: IkSteg[] = [
  { id: "identifiera", nar: "Okt-nov", rubrik: "Identifiera risker", vem: "Chefer", text: "Du registrerar de risker du ser i din verksamhet.", lank: "/intern-kontroll/risk/ny", kraverIkAnsvarig: false, hjul: { start: 9, langd: 2, ring: 1 } },
  { id: "bereda", nar: "Nov-dec", rubrik: "Bereda", vem: "Internkontrollansvarig och ledningsgruppen", text: "Internkontrollansvarig bereder alla risker och tar själv eller tillsammans med ledningsgruppen fram förslag till styrelsen.", lank: "/intern-kontroll/beredning", kraverIkAnsvarig: true, hjul: { start: 10, langd: 2, ring: 2 } },
  { id: "planera", nar: "Jan", rubrik: "Planera kontroller", vem: "Riskägare och internkontrollansvarig", text: "För varje risk i förslaget bestämmer vi vad som ska kontrolleras, hur, hur ofta och av vem.", lank: null, kraverIkAnsvarig: false, hjul: { start: 0, langd: 1, ring: 1 } },
  { id: "besluta", nar: "Feb", rubrik: "Besluta", vem: "Styrelsen", text: "Styrelsen fastställer årets internkontrollplan, på samma möte som rapporten för förra året.", lank: null, kraverIkAnsvarig: false, hjul: { start: 1, langd: 1, ring: 1 } },
  { id: "kontrollera", nar: "Hela året", rubrik: "Kontrollera", vem: "Riskägare", text: "Kontrollerna görs löpande. Vi stämmer av vid T1 och T2.", lank: "/intern-kontroll/foljupp", kraverIkAnsvarig: false, hjul: { start: 9, langd: 12, ring: 0 } },
  { id: "rapportera", nar: "Okt-feb", rubrik: "Rapportera", vem: "Internkontrollansvarig", text: "Under hösten samlar vi in resultatet från årets kontroller, samtidigt som nya risker identifieras. I januari sammanställs den interna kontrollrapporten och styrelsen får den i februari.", lank: "/intern-kontroll/koncern", kraverIkAnsvarig: true, hjul: { start: 9, langd: 5, ring: 3 } },
];

export const IK_PROCESS_ATERKOPPLING = "Resultatet från årets kontroller går in i nästa års riskanalys.";

/** Tillfällig notis, ta bort (sätt till null) när uppstartsåret är över. */
export const IK_PROCESS_UPPSTART: string | null = null;

/** Vilket steg som pågår en viss månad (0 = januari). */
export function aktivtIkSteg(manad: number): IkStegId {
  if (manad === 0) return "planera";
  if (manad === 1) return "besluta";
  if (manad === 9 || manad === 10) return "identifiera";
  if (manad === 11) return "bereda";
  return "kontrollera";
}

/** Lässtöd, inte beslutslogik. Årshjulet ovan beskriver kalendern; detta beskriver arbetsgången. */
export type IkFlodeId = "identifiera" | "beslut" | "planera" | "kontrollera" | "atgarda" | "folja-upp";
export type IkFlodeSteg = {
  id: IkFlodeId;
  rubrik: string;
  kort: string;
  varfor: string;
  vem: string;
  nar: string;
  var: string;
  gora: readonly string[];
  sedan: string;
  tankPa: string;
  lank: "/intern-kontroll/risk/ny" | "/intern-kontroll/beredning" | "/intern-kontroll/foljupp" | "/intern-kontroll/kontrollmoment" | "/intern-kontroll/atgarder" | "/intern-kontroll/koncern";
  lanktext: string;
  kraverIkAnsvarig: boolean;
};

export const IK_FLODE: readonly IkFlodeSteg[] = [
  {
    id: "identifiera", rubrik: "Identifiera risk", kort: "Vad kan gå fel i vår enhet?",
    varfor: "Synliggöra sådant som kan hindra enheten från att klara sitt uppdrag. Att registrera en risk är inte att erkänna ett fel – det visar att ni har koll.",
    vem: "Chefen, gärna tillsammans med vice chef och arbetsgruppen.",
    nar: "Normalt oktober–november inför nästa år. Uppstarten 2026 sker i november–december. Följ sista dagen i årets riskinventering.",
    var: "Intern kontroll → Mitt arbete → Identifiera risker → Registrera ny risk.",
    gora: ["Välj enhet, år och riskområde. Beskriv vad som kan hända, varför och vad följden blir.", "Ange riskägare och bedöm sannolikhet och konsekvens på skalan 1–4, utifrån de rutiner som redan finns.", "Beskriv gärna enhetens hantering. Kontrollmoment är frivilliga vid registreringen. Granska sammanfattningen och registrera risken."],
    sedan: "Risken finns i enhetens riskunderlag och kan beredas i den gemensamma risklistan. Du hittar den även under Följ upp risker → Väntar på beslut.",
    tankPa: "Ni kan börja hantera en känd risk direkt. Ni behöver inte vänta på urvalet till internkontrollplanen.",
    lank: "/intern-kontroll/risk/ny", lanktext: "Registrera risk", kraverIkAnsvarig: false,
  },
  {
    id: "beslut", rubrik: "Bereda och besluta", kort: "Vilka risker behöver en gemensam plan?",
    varfor: "Prioritera bolagets risker och skilja internkontrollplanens uppföljning från det som enheten hanterar lokalt.",
    vem: "Internkontrollansvarig bereder och tar själv eller tillsammans med ledningsgruppen fram förslag. Styrelsen fastställer internkontrollplanen.",
    nar: "Beredning i november–december. Förslagets kontroller förbereds i januari. Styrelsen beslutar i februari.",
    var: "Internkontrollansvarig: Intern kontroll → Leda arbetet → Granska risker. Chefen: Mitt arbete → Följ upp risker.",
    gora: ["Internkontrollansvarig går igenom riskunderlaget och dokumenterar bedömning, hantering och beslutsväg.", "Förslag till styrelsen tas fram av internkontrollansvarig själv eller tillsammans med ledningsgruppen.", "Chefen följer hanteringen i de tre grupperna: I internkontrollplanen, Enhetens egna risker och Väntar på beslut."],
    sedan: "Planrisker ska få planerade kontroller. Enhetens egna risker hanteras lokalt och kan också ha kontroller och åtgärder.",
    tankPa: "Rodret har ännu inget separat steg för att registrera styrelsens slutliga beslut. Markeringen I internkontrollplanen är därför inte i sig dokumentation av styrelsens beslut.",
    lank: "/intern-kontroll/beredning", lanktext: "Granska risker", kraverIkAnsvarig: true,
  },
  {
    id: "planera", rubrik: "Planera kontroll", kort: "Vad ska vi undersöka, när och av vem?",
    varfor: "Göra uppföljningen konkret: en kontroll undersöker om rutinerna fungerar och om risken är under kontroll.",
    vem: "Riskägaren och internkontrollansvarig planerar. En person väljs som ansvarig för varje kontrollmoment.",
    nar: "Förbered förslagets kontroller i januari inför styrelsens beslut i februari. Planera enhetens egna kontroller när de behövs.",
    var: "Följ upp risker → välj riskgrupp → Öppna risk → Kontrollmoment. En befintlig kontroll kan ändras via Redigera kontrollen på kontrollens sida.",
    gora: ["Öppna risken och lägg till ett kontrollmoment. Ange namn, beskrivning och metod.", "Bestäm frekvens och nästa kontrolldatum. Beskriv urval och underlag där det behövs.", "Välj kontrollansvarig och spara. Om personen ska dokumentera behöver hen också enhetens behörighet för internkontroll, tilldelad i Mitt team."],
    sedan: "Kontrollen finns under Följ upp risker → Genomför kontroll, med planerat datum och frekvens.",
    tankPa: "Ingen kontroll skapas automatiskt när en risk markeras som I internkontrollplanen. Uppföljningslistan visar planrisker som saknar kontroll, ansvarig eller nästa datum.",
    lank: "/intern-kontroll/foljupp", lanktext: "Öppna riskerna", kraverIkAnsvarig: false,
  },
  {
    id: "kontrollera", rubrik: "Genomföra kontroll", kort: "Fungerar det som vi har tänkt?",
    varfor: "Ta reda på hur rutinerna faktiskt fungerar och dokumentera både det som fungerar och det som behöver förbättras.",
    vem: "Den som genomför kontrollen dokumenterar med enhetens behörighet för internkontroll. Kontrollansvar i sig ger inte skrivrätt.",
    nar: "Löpande under året, enligt kontrollens frekvens och nästa kontrolldatum.",
    var: "Intern kontroll → Mitt arbete → Följ upp risker → Genomför kontroll → välj kontroll.",
    gora: ["Välj rätt år och period. Genomför kontrollen enligt metod och urval.", "Ange datum, genomförare, vad som granskades och bedöm resultatet. Beskriv en eventuell avvikelse.", "Skriv Iakttagelser och Slutsats och bifoga underlag vid behov. Klarmarkera och välj Skicka in kontrollen. Om arbetet inte är klart, spara som utkast."],
    sedan: "Det inskickade resultatet finns i kontrollens historik. Vid en avvikelse kan du skapa en kopplad åtgärd. Nästa kontrolldatum flyttas enligt frekvensen.",
    tankPa: "Ett utkast är inte en genomförd kontroll och flyttar inte fram nästa kontrolldatum.",
    lank: "/intern-kontroll/kontrollmoment", lanktext: "Öppna kontrollmoment", kraverIkAnsvarig: false,
  },
  {
    id: "atgarda", rubrik: "Åtgärda vid behov", kort: "Vad behöver vi förändra?",
    varfor: "Minska risken eller rätta en brist. Till skillnad från kontrollen, som undersöker, förändrar en åtgärd något.",
    vem: "Riskägaren samordnar och en vald åtgärdsansvarig genomför arbetet, med befintliga rättigheter i enheten.",
    nar: "Så snart ett behov är känt – före eller efter en kontroll. Följ åtgärdens slutdatum.",
    var: "Öppna risk → Åtgärder → + Åtgärd, eller Skapa åtgärd för avvikelsen efter en inskickad kontroll. Samlad uppföljning: Följ upp risker → Vidta åtgärd.",
    gora: ["Beskriv vad som ska göras och vilken risk eller brist det ska minska.", "Ange ansvarig, prioritet och slutdatum. Koppla till kontrollmoment när det är relevant och spara.", "Följ arbetet under Vidta åtgärd. Ändra status från Planerad till Pågående och Klar när arbetet är genomfört."],
    sedan: "Följ upp om åtgärden haft avsedd effekt, till exempel i nästa kontroll, och om riskbedömningen behöver ses över.",
    tankPa: "Även enhetens egna risker kan behöva åtgärder. En klarmarkerad åtgärd betyder inte automatiskt att risken har försvunnit.",
    lank: "/intern-kontroll/atgarder", lanktext: "Öppna åtgärder", kraverIkAnsvarig: false,
  },
  {
    id: "folja-upp", rubrik: "Följa upp och rapportera", kort: "Vad har vi lärt oss inför nästa år?",
    varfor: "Ge en samlad bild av kontroller, avvikelser och åtgärder och använda erfarenheterna i nästa års riskarbete.",
    vem: "Riskägare och chefer följer enhetens arbete. Internkontrollansvarig sammanställer rapporten till styrelsen.",
    nar: "Löpande, med avstämning vid T1 och T2. Resultat samlas under hösten, rapporten sammanställs i januari och lämnas till styrelsen i februari.",
    var: "Chefen: Följ upp risker och Överblick → Läget i internkontrollen. Rapportunderlag: Överblick → Rapporter. Årsövergång: Leda arbetet → Avsluta året.",
    gora: ["Kontrollera att planriskernas kontroller är genomförda och att avvikelser och kvarstående åtgärder följs upp.", "Följ också enhetens egna risker efter lokala behov, utan att blanda ihop dem med planens krav.", "Internkontrollansvarig samlar rapportunderlaget och använder Avsluta året för att ta med årets planrisker och kvarstående åtgärder till nästa år."],
    sedan: "Årets erfarenheter går in i nästa riskinventering. Överförda planrisker märks Från förra årets plan och bereds på nytt.",
    tankPa: "Överföringen till nästa år sker med en knapp i Avsluta året, inte automatiskt. Den innebär inte att riskerna redan är beslutade för nästa års plan.",
    lank: "/intern-kontroll/koncern", lanktext: "Öppna rapporter", kraverIkAnsvarig: true,
  },
];
