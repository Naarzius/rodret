import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Circle, ListChecks, Printer, ShieldAlert, Building2, HelpCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/lanseringsstatus")({
  component: LanseringsstatusPage,
  head: () => ({
    meta: [
      { title: "Lanseringsstatus – Rodret" },
      {
        name: "description",
        content:
          "Checklista över vad som återstår innan Rodret publiceras i verksamheten, inklusive punkter som kräver stöd från IT.",
      },
      { property: "og:title", content: "Lanseringsstatus – Rodret" },
      {
        property: "og:description",
        content:
          "Checklista över vad som återstår innan Rodret publiceras i verksamheten, inklusive punkter som kräver stöd från IT.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Punkt = { id: string; text: string; detalj?: string };

const IT: Punkt[] = [
  {
    id: "it-entra",
    text: "Microsoft-inloggning (Entra ID)",
    detalj:
      "IT registrerar Rodret som app i Organisationen:s Microsoft 365, godkänner openid/profile/email, lämnar app-ID och hemlighet samt lägger in återvändo-adressen.",
  },
  { id: "it-vilka", text: "Vilka får logga in?", detalj: "Hela organisationen med arbetskonto, eller en styrd Entra-grupp?" },
  {
    id: "it-avslut",
    text: "Åtkomst upphör när någon slutar",
    detalj: "Koppling till Entra så att avslutade anställda tappar åtkomst automatiskt.",
  },
  { id: "it-domän", text: "Egen webbadress", detalj: "T.ex. rodret.org.se med DNS-post och certifikat." },
  {
    id: "it-epost",
    text: "E-post i Organisationen:s namn",
    detalj: "Påminnelser och inbjudningar från org.se-adress – kräver godkänd avsändardomän.",
  },
  {
    id: "it-datalagring",
    text: "Godkännande av datalagring",
    detalj:
      "Informationssäkerhet/dataskydd: personuppgifter (namn, e-post, kommentarer), biträdesavtal och registerförteckning.",
  },
  {
    id: "it-klassning",
    text: "Informationsklassning",
    detalj: "Internkontroll och avvikelser kan vara känsligt – beslut om nivå och begränsningar.",
  },
  {
    id: "it-forvaltning",
    text: "Systemförteckning, systemägare och förvaltare",
    detalj: "Vem äger verktyget om nuvarande ansvarig byter roll?",
  },
  { id: "it-lank", text: "Länk från intranät och verksamhetshandboken" },
];

const EGET: Punkt[] = [
  { id: "eg-testdata", text: "Rensa all testdata och lägga in skarpa mål och risker" },
  { id: "eg-affarsplan", text: "Kontrollera affärsplanens texter och indikatorer mot senaste versionen" },
  { id: "eg-org", text: "Lägga in hela organisationsträdet med chefer, huvudansvariga och behörigheter" },
  { id: "eg-deadlines", text: "Sätta årets deadlines: budget, T1–T3, bokslut och internkontroll" },
  { id: "eg-roller", text: "Utse verksamhetsstrateg/internkontrollansvarig och administratör" },
  {
    id: "eg-rutin",
    text: "Rutin för behörigheter",
    detalj: "Nya konton startar utan rättigheter – vem tilldelar, och hur snabbt?",
  },
  { id: "eg-utbildning", text: "Gå igenom utbildningsmaterial och introduktionstur" },
  { id: "eg-test", text: "Testomgång med 3–5 riktiga chefer på en skarp period" },
  { id: "eg-kommunikation", text: "Kommunikationsplan: när, till vilka, vilket stöd" },
  { id: "eg-backup", text: "Säkerhetskopiering, återställning och supportväg" },
  { id: "eg-tillganglighet", text: "Tillgänglighet och kort dataskyddsinformation till användarna" },
];

const FRAGOR: Punkt[] = [
  { id: "fr-paminnelser", text: "Automatiska påminnelser via e-post, eller räcker notiser i verktyget?" },
  { id: "fr-kaptenen", text: "Ska AI-assistenten Rodret begränsas till vissa roller i första skedet?" },
];

const ALLA = [...IT, ...EGET, ...FRAGOR];
const LS_KLAR = "rodret.lansering.klara";
const LS_NOT = "rodret.lansering.anteckningar";

function LanseringsstatusPage() {
  const [klara, setKlara] = useState<Record<string, boolean>>({});
  const [anteckningar, setAnteckningar] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      setKlara(JSON.parse(localStorage.getItem(LS_KLAR) ?? "{}"));
      setAnteckningar(JSON.parse(localStorage.getItem(LS_NOT) ?? "{}"));
    } catch {
      /* tom */
    }
  }, []);

  const spara = (nyaKlara: Record<string, boolean>, nyaNot: Record<string, string>) => {
    try {
      localStorage.setItem(LS_KLAR, JSON.stringify(nyaKlara));
      localStorage.setItem(LS_NOT, JSON.stringify(nyaNot));
    } catch {
      /* tom */
    }
  };

  const vaxla = (id: string) => {
    const nya = { ...klara, [id]: !klara[id] };
    setKlara(nya);
    spara(nya, anteckningar);
  };

  const skrivNot = (id: string, v: string) => {
    const nya = { ...anteckningar, [id]: v };
    setAnteckningar(nya);
    spara(klara, nya);
  };

  const antalKlara = ALLA.filter((p) => klara[p.id]).length;

  const Sektion = ({
    ikon: Ikon,
    titel,
    underrubrik,
    punkter,
  }: {
    ikon: typeof ShieldAlert;
    titel: string;
    underrubrik: string;
    punkter: Punkt[];
  }) => (
    <section className="break-inside-avoid rounded-2xl border border-border/70 bg-card p-6 shadow-sm">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-red-soft text-brand-red">
          <Ikon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-sans text-xl font-bold text-foreground">{titel}</h2>
          <p className="font-serif text-sm text-muted-foreground">{underrubrik}</p>
        </div>
      </div>
      <div className="space-y-3">
        {punkter.map((p) => {
          const ar = !!klara[p.id];
          return (
            <div
              key={p.id}
              className={`rounded-xl border p-4 transition ${
                ar ? "border-brand-green/40 bg-status-green-bg/50" : "border-transparent bg-muted/50"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => vaxla(p.id)}
                  aria-pressed={ar}
                  aria-label={ar ? `Markera ${p.text} som ej klar` : `Markera ${p.text} som klar`}
                  className="mt-0.5 shrink-0 cursor-pointer rounded-full text-muted-foreground transition hover:text-brand-red"
                >
                  {ar ? (
                    <CheckCircle2 className="h-5 w-5 text-brand-green" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`font-sans text-sm font-bold ${ar ? "text-muted-foreground line-through" : ""}`}>
                    {p.text}
                  </p>
                  {p.detalj && (
                    <p className="mt-0.5 font-serif text-sm text-muted-foreground">{p.detalj}</p>
                  )}
                  <textarea
                    value={anteckningar[p.id] ?? ""}
                    onChange={(e) => skrivNot(p.id, e.target.value)}
                    placeholder="Anteckning …"
                    rows={2}
                    className="mt-3 w-full rounded-lg border border-border bg-card px-3 py-2 font-serif text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-red/60 focus:ring-2 focus:ring-brand-red/20 print:hidden"
                  />
                  {anteckningar[p.id] && (
                    <p className="mt-2 hidden font-serif text-sm text-muted-foreground print:block">
                      {anteckningar[p.id]}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <Link
          to="/hem"
          className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-brand-red hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Till startsidan
        </Link>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Skriv ut / spara som PDF
        </Button>
      </div>

      <header className="mb-6 rounded-2xl bg-brand-red p-8 text-primary-foreground shadow-sm">
        <p className="font-sans text-xs font-bold uppercase tracking-[0.18em] opacity-90">
          Tillfällig sida – underlag för möte
        </p>
        <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight md:text-4xl">
          Lanseringsstatus för Rodret
        </h1>
        <p className="mt-3 max-w-2xl font-serif text-base opacity-95">
          Det här är kvar att göra innan verktyget släpps i verksamheten. Listan är uppdelad på det som kräver stöd
          från IT, det som är verksamhetens eget arbete och de frågor som behöver beslutas.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 font-sans text-sm font-semibold">
            <ListChecks className="h-4 w-4" />
            {ALLA.length} punkter totalt
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 font-sans text-sm font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            {antalKlara} redan klara
          </span>
        </div>
      </header>

      <div className="grid gap-5">
        <Sektion
          ikon={ShieldAlert}
          titel="Kräver stöd från IT"
          underrubrik="Ta med detta till mötet med digitaliseringschefen."
          punkter={IT}
        />
        <Sektion
          ikon={Building2}
          titel="Vi äger själva"
          underrubrik="Verksamhetens eget arbete inför lansering."
          punkter={EGET}
        />
        <Sektion
          ikon={HelpCircle}
          titel="Öppna frågor att besluta"
          underrubrik="Behöver ett beslut innan publicering."
          punkter={FRAGOR}
        />
      </div>
    </div>
  );
}
