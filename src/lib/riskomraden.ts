/**
 * Gemensam taxonomi för internkontroll: riskområden och föreslagna delområden.
 * Riskområdena är styrda val (så att risker kan aggregeras över hela Organisationen),
 * delområdena är förslag som kan kompletteras med fritext.
 */

export type Riskomrade = {
  namn: string;
  beskrivning: string;
  delomraden: string[];
  /** En typisk risk inom området. */
  exempel: string;
  /** Gränsfall som hör till ett annat område, eller null. */
  horInteHit: string | null;
};

export const RISKOMRADEN: Riskomrade[] = [
  {
    namn: "Ekonomi & finansiering",
    beskrivning: "Redovisning, likviditet, finansiering och intäkter",
    delomraden: ["Redovisning & bokslut", "Budget & prognos", "Fakturahantering & utbetalningar", "Hyresförluster & kravhantering", "Finansiering & ränterisk", "Attest & behörigheter"],
    exempel: "En faktura betalas till fel mottagare eller med fel belopp.",
    horInteHit: "Kostnader i ett enskilt byggprojekt. De hör till Projekt & nyproduktion.",
  },
  {
    namn: "Upphandling & leverantörer",
    beskrivning: "LOU, avtal, inköp och leverantörsberoenden",
    delomraden: ["Upphandling & LOU", "Direktupphandling", "Avtalsuppföljning", "Leverantörsberoende", "Entreprenörsstyrning"],
    exempel: "Inköp görs utanför ramavtal.",
    horInteHit: "Mutor och jäv vid inköp. De hör till Oegentligheter.",
  },
  {
    namn: "Uthyrning & kundservice",
    beskrivning: "Uthyrning, kundtjänst, service och kundnöjdhet",
    delomraden: ["Uthyrning & kösystem", "Vakanser", "Kundtjänst & felanmälan", "Serviceleverans", "Kundnöjdhet", "Kommunikation till hyresgäst", "Klagomålshantering"],
    exempel: "Felanmälningar blir liggande utan återkoppling till hyresgästen.",
    horInteHit: "Otrygghet och störningar i området. Det hör till Trygghet & bosocialt.",
  },
  {
    namn: "Trygghet & bosocialt",
    beskrivning: "Trygghet i bostadsområden, störningar och social hållbarhet",
    delomraden: ["Trygghet i bostadsområdet", "Störningar", "Bosociala frågor", "Olovlig andrahandsuthyrning", "Samverkan med kommun och polis", "Social hållbarhet"],
    exempel: "Otryggheten ökar i ett område utan att vi upptäcker det i tid.",
    horInteHit: "Service och bemötande mot enskilda hyresgäster. Det hör till Uthyrning & kundservice.",
  },
  {
    namn: "Fastighet & underhåll",
    beskrivning: "Fastighetsbestånd, teknik, drift och säkerhet i husen",
    delomraden: ["Planerat underhåll", "Akut underhåll & jour", "Brandskydd", "Energi & drift", "Skadedjur & fukt", "OVK & lagstadgade besiktningar"],
    exempel: "Lagstadgade besiktningar missas.",
    horInteHit: "Ny- och ombyggnadsprojekt. De hör till Projekt & nyproduktion.",
  },
  {
    namn: "Projekt & nyproduktion",
    beskrivning: "Byggprojekt, investeringar och projektstyrning",
    delomraden: ["Nyproduktion", "Ombyggnad & renovering", "Investeringar & projektekonomi", "Projektstyrning", "Tidplan & kvalitet"],
    exempel: "Ett byggprojekt blir dyrare eller senare än beslutat.",
    horInteHit: "Löpande underhåll. Det hör till Fastighet & underhåll.",
  },
  {
    namn: "Personal & arbetsmiljö",
    beskrivning: "Medarbetare, kompetens, hälsa och säkerhet",
    delomraden: ["Kompetensförsörjning", "Nyckelpersonberoende", "Fysisk arbetsmiljö", "Organisatorisk & social arbetsmiljö", "Sjukfrånvaro & rehab", "Hot & våld"],
    exempel: "En nyckelperson slutar och ingen annan kan uppgiften.",
    horInteHit: null,
  },
  {
    namn: "Styrning & organisation",
    beskrivning: "Beslutsvägar, roller, rutiner och beredskap",
    delomraden: ["Delegationsordning", "Roller & ansvar", "Beslutsunderlag", "Styrande dokument", "Rutiner & dokumentation", "Uppföljning & rapportering", "Krisberedskap & kontinuitet"],
    exempel: "Beslut fattas utan att det framgår vem som har mandat.",
    horInteHit: "IT-avbrott och dataförlust. Det hör till IT & informationssäkerhet.",
  },
  {
    namn: "Lag & regelefterlevnad",
    beskrivning: "Lagkrav som inte har ett eget område",
    delomraden: ["GDPR & personuppgifter", "Hyreslagen", "Offentlighet & sekretess", "Skatt & moms", "Tillstånd & myndighetskrav"],
    exempel: "Personuppgifter sparas längre än vi får.",
    horInteHit: "Lagkrav som har ett eget område, som arbetsmiljö, miljö och upphandling.",
  },
  {
    namn: "Oegentligheter",
    beskrivning: "Mutor, jäv, bedrägeri och otillbörlig påverkan",
    delomraden: ["Muta & bestickning", "Jäv & bisysslor", "Bedrägeri & förskingring", "Otillbörlig påverkan", "Otillåtna gynnanden vid uthyrning", "Visselblåsning"],
    exempel: "En medarbetare gynnar en närstående vid uthyrning eller inköp.",
    horInteHit: "Fel som beror på slarv eller okunskap. De hör till området där felet görs.",
  },
  {
    namn: "IT & informationssäkerhet",
    beskrivning: "System, data, driftsäkerhet och cyberhot",
    delomraden: ["Behörighetsstyrning", "Driftstörning & tillgänglighet", "Cyberattack & intrång", "Backup & återställning", "Systemberoende & leverantör", "Informationsklassning"],
    exempel: "Behörigheter finns kvar efter att en medarbetare har slutat.",
    horInteHit: "Kriser som slår ut mer än IT. De hör till Styrning & organisation.",
  },
  {
    namn: "Miljö & klimat",
    beskrivning: "Klimatpåverkan, klimatanpassning, avfall och föroreningar",
    delomraden: ["Klimatanpassning", "Energianvändning & utsläpp", "Avfall & återvinning", "Förorenad mark", "Miljöbalken & miljökrav"],
    exempel: "Fastigheter skadas vid skyfall eftersom dagvattnet inte kan tas om hand.",
    horInteHit: "Social hållbarhet. Det hör till Trygghet & bosocialt.",
  },
  {
    namn: "Omvärld & strategi",
    beskrivning: "Efterfrågan, politiska beslut, ägarkrav och förändringar i omvärlden",
    delomraden: ["Efterfrågan & befolkningsutveckling", "Ägardirektiv & politiska beslut", "Ny lagstiftning & reglering", "Konjunktur & byggkostnader", "Varumärke & kommunikation"],
    exempel: "Efterfrågan på lägenheter minskar i delar av beståndet.",
    horInteHit: "Ränterisk på våra lån. Den hör till Ekonomi & finansiering.",
  },
];

export const RISKOMRADE_NAMN = RISKOMRADEN.map((r) => r.namn);

export function delomradenFor(riskomrade: string | null | undefined): string[] {
  if (!riskomrade) return [];
  return RISKOMRADEN.find((r) => r.namn === riskomrade)?.delomraden ?? [];
}
