/**
 * Onboarding i Rodret — klickbara guide-sidor (kapitel) + en guidad tur
 * som pekar på riktiga element i gränssnittet.
 *
 * Innehållet är rollanpassat: chef, strateggrupp (granskare) och admin.
 * Framsteg sparas lokalt per användare (ingen backend krävs).
 */

export type Spar = "chef" | "granskare" | "admin";

export type GuideKapitel = {
  id: string;
  titel: string;
  ingress: string;
  /** Punktlista med det konkreta chefen ska göra. */
  steg: string[];
  /** Kort tips-ruta, valfri. */
  tips?: string;
  /** Länk in i verktyget där man gör det på riktigt. */
  cta?: { label: string; to: string };
  /** Plats för egen inspelad film (klistra in URL när ni spelat in). */
  videoUrl?: string;
  /** Vilka spår kapitlet gäller för. */
  spar: Spar[];
  /** Uppskattad tid att gå igenom. */
  minuter: number;
};

export const GUIDE_KAPITEL: GuideKapitel[] = [
  {
    id: "valkommen",
    titel: "Välkommen till Rodret",
    ingress:
      "Rodret är Organisationen:s verktyg för verksamhetsstyrning: här planerar du dina verksamhetsmål, följer upp dem under året och rapporterar läget uppåt i organisationen.",
    steg: [
      "Vänstermenyn är din karta — Verksamhetsstyrning, Intern kontroll och Administration.",
      "Vyväljaren högst upp i menyn bestämmer vilken enhet du tittar på. Den startar alltid på din egen enhet.",
      "Hem är din startsida: 'Att göra nu' visar exakt vad som väntar på dig just nu.",
      "Rodret (nere till höger) är AI-assistenten du kan ställa frågor till om affärsplanen och dina mål.",
    ],
    tips: "Tryck ⌘K (eller Ctrl+K) var som helst i verktyget för att söka fram en sida eller ett mål.",
    spar: ["chef", "granskare", "admin"],
    minuter: 2,
  },
  {
    id: "affarsplanen",
    titel: "Börja i affärsplanen",
    ingress:
      "Alla verksamhetsmål hänger ihop med Organisationen:s affärsplan. Målområde → affärsmål → ditt verksamhetsmål. Det är den röda tråden.",
    steg: [
      "Läs affärsplanen och hitta det affärsmål din enhet bidrar mest till.",
      "Öppna 'Den röda tråden' för att se hur enheternas mål kopplas till affärsmålen.",
      "Ett verksamhetsmål ska alltid kunna besvara: vilket affärsmål hjälper vi framåt?",
    ],
    cta: { label: "Öppna Den röda tråden", to: "/styrkedjan" },
    spar: ["chef", "granskare", "admin"],
    minuter: 3,
  },
  {
    id: "registrera-mal",
    titel: "Registrera ditt första verksamhetsmål",
    ingress:
      "Under 'Planera verksamheten' registrerar du målet i en guide, steg för steg. Du kan spara som utkast och fortsätta senare.",
    steg: [
      "Gå till Planera verksamheten och klicka 'Registrera nytt verksamhetsmål'.",
      "Välj målområde och affärsmål — det ger kopplingen till affärsplanen.",
      "Formulera målet konkret och mätbart: vad ska vara annorlunda, och hur vet vi det?",
      "Välj enhet och ansvarig chef för målet.",
      "Skicka in målet till målgranskarna för granskning.",
    ],
    tips: "Hellre två skarpa mål än sex luddiga. Målet ska gå att följa upp med trafikljus tre gånger om året.",
    cta: { label: "Registrera ett mål", to: "/mal" },
    spar: ["chef", "admin"],
    minuter: 5,
  },
  {
    id: "aktiviteter",
    titel: "Lägg till aktiviteter",
    ingress:
      "Aktiviteterna är hur ni tar er till målet. De registreras på målet och kan följas upp under året.",
    steg: [
      "Öppna målet och lägg till aktiviteter i guiden.",
      "Skriv en tydlig titel och en beskrivning av vad som faktiskt ska göras.",
      "Sätt ansvarig person och 'Klar senast'-datum.",
      "Bocka av aktiviteter löpande — de syns i uppföljningen.",
    ],
    cta: { label: "Till mina mål", to: "/mal" },
    spar: ["chef", "admin"],
    minuter: 3,
  },
  {
    id: "uppfoljning",
    titel: "Följ upp verksamheten",
    ingress:
      "Tre gånger om året (T1, T2, T3) sätter du trafikljus och kommenterar varje mål. Verktyget vet själv vilken period som är aktuell utifrån deadlines.",
    steg: [
      "Gå till Följ upp verksamheten — aktuell period är förvald.",
      "Sätt trafikljus (grön/gul/röd) och skriv en kommentar per mål.",
      "Klarmarkera målet när kommentaren är klar.",
      "Kommentera ekonomin och klarmarkera den.",
      "Skriv en övergripande kommentar för enheten.",
    ],
    tips: "Rodret kan hjälpa dig att formulera den övergripande kommentaren utifrån dina mål och trafikljus.",
    cta: { label: "Öppna uppföljningen", to: "/uppfoljningar" },
    spar: ["chef", "admin"],
    minuter: 5,
  },
  {
    id: "skicka-in",
    titel: "Skicka in perioden",
    ingress:
      "När alla mål, ekonomin och den övergripande kommentaren är klarmarkerade låses knappen upp längst ner: skicka in perioden för din enhet.",
    steg: [
      "Kontrollera checklistan längst ner i uppföljningen — den visar vad som saknas.",
      "Klicka 'Skicka in' när allt är grönt.",
      "På Hem ser du nedräkning till deadline och om något återstår att lämna in.",
      "Behöver du ändra i efterhand går det — inget låser sig efter deadline.",
    ],
    cta: { label: "Till uppföljningen", to: "/uppfoljningar" },
    spar: ["chef", "admin"],
    minuter: 2,
  },
  {
    id: "rapport",
    titel: "Rapport och export",
    ingress:
      "När perioden är inlämnad kan du ta ut en färdig rapport per enhet — strukturerad per målområde och affärsmål.",
    steg: [
      "Gå till Rapporter och välj period.",
      "Ladda ner som Word, eller spara rapporten i arkivet.",
      "Tomma målområden döljs automatiskt så rapporten blir läsbar.",
    ],
    cta: { label: "Öppna Rapporter", to: "/rapport" },
    spar: ["chef", "granskare", "admin"],
    minuter: 2,
  },
  {
    id: "intern-kontroll",
    titel: "Intern kontroll",
    ingress:
      "Här registrerar du risker, bedömer sannolikhet och konsekvens, och följer upp kontrollmoment och åtgärder.",
    steg: [
      "Registrera ny risk i guiden — beskriv risk & konsekvens.",
      "Bedöm sannolikhet och konsekvens i matrisen.",
      "Följ upp risker: kontrollmoment och åtgärder med ansvarig och datum.",
    ],
    cta: { label: "Till intern kontroll", to: "/intern-kontroll/foljupp" },
    spar: ["chef", "admin"],
    minuter: 4,
  },
  {
    id: "granskning",
    titel: "Granska inkomna mål",
    ingress:
      "Målgranskarna granskar målen i en inkorg grupperad per enhet: godkänn, begär komplettering eller starta en dialog med chefen.",
    steg: [
      "Öppna Granska mål — 'Att granska' först.",
      "Öppna ett mål och läs kopplingen till affärsmålet.",
      "Godkänn, eller skicka tillbaka med en tydlig motivering.",
      "Använd dialogen per mål när ni behöver resonera med chefen.",
    ],
    cta: { label: "Till granskningen", to: "/affarsplan/granskning/helhetsbild" },
    spar: ["granskare", "admin"],
    minuter: 4,
  },
  {
    id: "administration",
    titel: "Administration",
    ingress:
      "Som administratör sätter du deadlines, lägger upp användare med behörighet på enhet och laddar upp systemdokument.",
    steg: [
      "Sätt deadlines per period — de styr vilken period verktyget står i.",
      "Lägg upp nya användare och ge behörighet på rätt enhet.",
      "Ladda upp affärsplan och andra dokument under Dokument.",
    ],
    cta: { label: "Till deadlines", to: "/administration/deadlines" },
    spar: ["admin"],
    minuter: 3,
  },
];

export function kapitelForSpar(spar: Spar): GuideKapitel[] {
  return GUIDE_KAPITEL.filter((k) => k.spar.includes(spar));
}

export const SPAR_ETIKETT: Record<Spar, string> = {
  chef: "Chef",
  granskare: "Målgranskare",
  admin: "Administratör",
};

/* ---------- Framsteg (localStorage) ---------- */

const nyckel = (userId: string | undefined, suffix: string) =>
  `rodret.onboarding.${userId ?? "anon"}.${suffix}`;

function las<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function skriv(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* tystnad — onboarding får aldrig krascha appen */
  }
}

export function lasKlara(userId?: string): string[] {
  return las<string[]>(nyckel(userId, "klara"), []);
}

export function sattKlar(userId: string | undefined, kapitelId: string, klar: boolean) {
  const nu = new Set(lasKlara(userId));
  if (klar) nu.add(kapitelId);
  else nu.delete(kapitelId);
  skriv(nyckel(userId, "klara"), [...nu]);
}

export function turVisad(userId?: string): boolean {
  return las<boolean>(nyckel(userId, "tur"), false);
}

export function sattTurVisad(userId: string | undefined, visad = true) {
  skriv(nyckel(userId, "tur"), visad);
}

/* ---------- Guidad tur ---------- */

export type TurSteg = {
  /** data-tour-attribut på elementet som ska pekas ut. */
  target?: string;
  titel: string;
  text: string;
};

export const TUR_STEG: TurSteg[] = [
  {
    titel: "Snabb rundtur — 60 sekunder",
    text:
      "Jag visar de fem ställen du behöver känna till. Du kan avbryta när du vill och starta turen igen från Hem.",
  },
  {
    target: "scope",
    titel: "Vyväljaren",
    text:
      "Här väljer du vilken enhet du tittar på. Den startar alltid på din egen enhet — vill du se andras mål navigerar du i organisationsträdet.",
  },
  {
    target: "nav-verksamhet",
    titel: "Verksamhetsstyrning",
    text:
      "Planera verksamheten (registrera mål), Följ upp verksamheten (trafikljus & kommentarer), Den röda tråden och Rapporter.",
  },
  {
    target: "sok",
    titel: "Sök",
    text: "Sök fram sidor och mål direkt. Fungerar även med ⌘K / Ctrl+K.",
  },
  {
    target: "kaptenen",
    titel: "Rodret",
    text:
      "AI-assistenten. Fråga om affärsplanen, dina mål eller be om hjälp att formulera en kommentar.",
  },
  {
    titel: "Klart!",
    text:
      "Nu känner du till grunderna. Du kan starta turen igen från Hem när du vill.",
  },
];
