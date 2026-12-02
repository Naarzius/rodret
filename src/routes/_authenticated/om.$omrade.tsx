import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { ArrowLeft, ArrowRight, Compass, Target, PenLine, BarChart3, ListChecks } from "lucide-react";


const KEYS = ["malomrade", "affarsmal", "verksamhetsmal", "nyckeltal", "aktiviteter"] as const;
type Key = (typeof KEYS)[number];

export const Route = createFileRoute("/_authenticated/om/$omrade")({
  parseParams: ({ omrade }) => {
    if (!KEYS.includes(omrade as Key)) throw notFound();
    return { omrade: omrade as Key };
  },
  component: OmSida,
  notFoundComponent: () => (
    <PageContent>
      <p className="text-sm text-muted-foreground">Sidan finns inte.</p>
      <Link to="/hem" className="mt-4 inline-flex items-center gap-1 text-sm text-brand-red">
        <ArrowLeft className="h-4 w-4" /> Tillbaka
      </Link>
    </PageContent>
  ),
});



const META: Record<Key, {
  nr: number;
  eyebrow: string;
  title: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "teal" | "burgundy" | "red" | "green";
}> = {
  malomrade:      { nr: 1, eyebrow: "Steg 1 · Affärsplan",  title: "Målområde",      tagline: "Så delar vi in vad vi ska åstadkomma", icon: Compass,    tone: "teal" },
  affarsmal:      { nr: 2, eyebrow: "Steg 2 · Organisationen-nivå",    title: "Affärsmål",      tagline: "Det ledningen vill att vi ska nå",     icon: Target,     tone: "burgundy" },
  verksamhetsmal: { nr: 3, eyebrow: "Steg 3 · Ditt ansvar", title: "Verksamhetsmål", tagline: "Din enhets bidrag till affärsmålen",   icon: PenLine,    tone: "red" },
  nyckeltal:      { nr: 4, eyebrow: "Steg 4 · Så mäter vi", title: "Nyckeltal",      tagline: "Så vet vi att vi rör oss åt rätt håll",icon: BarChart3,  tone: "teal" },
  aktiviteter:    { nr: 5, eyebrow: "Steg 5 · Så gör vi",   title: "Aktiviteter",    tagline: "Det konkreta arbetet under året",      icon: ListChecks, tone: "green" },
};

function toneClasses(tone: "teal" | "burgundy" | "red" | "green") {
  switch (tone) {
    case "red":      return { bg: "bg-brand-red", soft: "bg-brand-red-soft", text: "text-brand-red", ring: "ring-brand-red/30" };
    case "teal":     return { bg: "bg-brand-teal", soft: "bg-[color:oklch(0.94_0.05_170)]", text: "text-brand-teal", ring: "ring-brand-teal/30" };
    case "green":    return { bg: "bg-brand-green", soft: "bg-[color:oklch(0.95_0.04_150)]", text: "text-brand-green", ring: "ring-brand-green/30" };
    case "burgundy": return { bg: "bg-brand-burgundy", soft: "bg-brand-cream", text: "text-brand-burgundy", ring: "ring-brand-burgundy/30" };
  }
}

function OmSida() {
  const { omrade } = Route.useParams() as { omrade: Key };
  const meta = META[omrade];
  const t = toneClasses(meta.tone);
  const Icon = meta.icon;

  return (
    <>
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.tagline}
      />
      <PageContent>
        {/* Stegräknare */}
        <StegRad aktivt={omrade} />

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className={"rounded-2xl border border-border bg-card p-6 md:p-8 ring-1 " + t.ring}>
            <div className="flex items-center gap-3">
              <div className={"flex h-12 w-12 items-center justify-center rounded-2xl " + t.bg + " text-white"}>
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <div className="font-hand text-base text-muted-foreground">Steg {meta.nr}</div>
                <h2 className="font-sans text-2xl font-extrabold">{meta.title}</h2>
              </div>
            </div>

            <div className="mt-6 space-y-6 font-serif text-[15px] leading-relaxed text-foreground">
              {omrade === "malomrade" && <TextMalomrade />}
              {omrade === "affarsmal" && <TextAffarsmal />}
              {omrade === "verksamhetsmal" && <TextVerksamhetsmal />}
              {omrade === "nyckeltal" && <TextNyckeltal />}
              {omrade === "aktiviteter" && <TextAktiviteter />}
            </div>
          </div>

          <aside className="space-y-3">
            <Link
              to="/hem"
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-sans font-bold hover:border-brand-red/40"
            >
              <ArrowLeft className="h-4 w-4" /> Tillbaka till Hem
            </Link>

            {omrade === "verksamhetsmal" && (
              <Link
                to="/mal/ny"
                className="flex items-center justify-between rounded-xl bg-brand-red px-4 py-3 text-sm font-sans font-bold text-white hover:bg-brand-red/90"
              >
                Registrera nytt verksamhetsmål
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {(omrade === "nyckeltal" || omrade === "aktiviteter") && (
              <Link
                to="/mal"
                className="flex items-center justify-between rounded-xl bg-brand-red px-4 py-3 text-sm font-sans font-bold text-white hover:bg-brand-red/90"
              >
                {omrade === "nyckeltal" ? "Till mina mål – registrera nyckeltal" : "Till mina mål – registrera aktiviteter"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {omrade === "malomrade" && (
              <Link
                to="/affarsplan/malomraden"
                className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm font-sans font-bold hover:border-brand-red/40"
              >
                Till affärsplan · Målområden
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {omrade === "affarsmal" && (
              <Link
                to="/affarsplan/affarsmal"
                className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm font-sans font-bold hover:border-brand-red/40"
              >
                Till affärsplan · Affärsmål
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </aside>
        </div>
      </PageContent>
    </>
  );
}

// ---------- Stegrad ----------
function StegRad({ aktivt }: { aktivt: Key }) {
  const items: { key: Key; label: string }[] = [
    { key: "malomrade", label: "Målområde" },
    { key: "affarsmal", label: "Affärsmål" },
    { key: "verksamhetsmal", label: "Verksamhetsmål" },
    { key: "nyckeltal", label: "Nyckeltal" },
    { key: "aktiviteter", label: "Aktiviteter" },
  ];
  return (
    <div className="grid gap-2 md:grid-cols-5">
      {items.map((it, i) => {
        const active = it.key === aktivt;
        return (
          <Link
            key={it.key}
            to="/om/$omrade"
            params={{ omrade: it.key }}
            className={
              "rounded-xl border px-3 py-2 text-sm font-sans font-bold transition-colors " +
              (active
                ? "border-brand-red bg-brand-red-soft text-brand-red"
                : "border-border bg-card text-muted-foreground hover:border-brand-red/40 hover:text-foreground")
            }
          >
            <div className="text-xs font-hand text-muted-foreground">Steg {i + 1}</div>
            {it.label}
          </Link>
        );
      })}
    </div>
  );
}

function TextMalomrade() { return <p>Målområden samlar organisationens prioriteringar. Lägg till egna målområden under Affärsplan.</p>; }
function TextAffarsmal() { return <p>Affärsmål beskriver vad organisationen vill uppnå. Registrera egna affärsmål och koppla enhetens verksamhetsmål till dem.</p>; }

// ---------- Innehåll: Verksamhetsmål ----------
function TextVerksamhetsmal() {
  return (
    <>
      <p>
        Ett <strong>verksamhetsmål</strong> är det mål som du som chef sätter för din enhet. Det beskriver
        vad just din verksamhet ska bidra med under året – kopplat till ett eller flera affärsmål. Verksamhetsmålet
        blir din tydliga inriktning och det du sedan följer upp per period.
      </p>
      <h3 className="font-sans text-sm font-bold uppercase tracking-wide">Tänk på det här när du formulerar ditt verksamhetsmål</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li><strong>SMART:</strong> Specifikt, Mätbart, Accepterat, Realistiskt, Tidsatt.</li>
        <li><strong>Ett mål – en tydlig ambition.</strong> Undvik att stapla flera ambitioner i samma mål. Om det finns ett "och" i titeln – dela upp.</li>
        <li><strong>Utgå från affärsmålet.</strong> Fråga dig: <em>hur bidrar min enhet konkret till att Organisationen når det här affärsmålet?</em></li>
        <li><strong>Formulera effekt, inte aktivitet.</strong> Målet beskriver vad som ska hända ute i verksamheten – inte vad du ska göra. "Göra en utbildning" är en aktivitet; "Öka kundnöjdheten till 82" är ett mål.</li>
        <li><strong>Sätt en nivå.</strong> Skriv ut var ni ska landa (t.ex. procent, antal, index eller status). Utan nivå går det inte att följa upp.</li>
        <li><strong>Tidsätt.</strong> Ange när målet ska vara nått – oftast vid årets slut, men det kan också vara per tertial.</li>
        <li><strong>Förankra hos medarbetarna.</strong> Ett mål som teamet varit med och format blir ett mål som teamet driver.</li>
      </ul>
      <p className="text-sm text-muted-foreground">
        När målet är formulerat konkretiserar du det med <em>nyckeltal</em> (så mäter vi) och <em>aktiviteter</em>
        (så gör vi det).
      </p>
    </>
  );
}

// ---------- Innehåll: Nyckeltal ----------
function TextNyckeltal() {
  return (
    <>
      <p>
        Ett <strong>nyckeltal</strong> är det mått vi använder för att veta om verksamhetsmålet rör sig åt
        rätt håll. Det översätter målet från ord till siffra – och gör det möjligt att följa upp under året.
      </p>
      <h3 className="font-sans text-sm font-bold uppercase tracking-wide">Så väljer du bra nyckeltal</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li><strong>Mät effekt, inte aktivitet.</strong> Antal utskickade enkäter är aktivitet – <em>NKI</em> är effekt. Prioritera det senare.</li>
        <li><strong>Välj få, men rätt.</strong> 1–3 nyckeltal per mål räcker oftast. Fler späder ut fokus.</li>
        <li><strong>Sätt ett målvärde.</strong> Ett nyckeltal utan siffra är bara en rubrik. Ange enhet (%, kr, st, index, dagar) och nivå.</li>
        <li><strong>Bestäm mätfrekvens.</strong> Följs det upp per månad, tertial eller år? Matcha frekvensen med hur snabbt effekten hinner uppstå.</li>
        <li><strong>Bestäm hur du mäter.</strong> Vilken källa (enkät, system, rapport)? Vem hämtar värdet? Skriv ner det så det blir återupprepbart.</li>
        <li><strong>Utgångsvärde.</strong> Vad ligger vi på idag? Utan startpunkt är det svårt att se rörelse.</li>
        <li><strong>Kombinera resultat- och drivande mått.</strong> Resultatmått (t.ex. NKI, sjukfrånvaro) visar effekten. Drivande mått (t.ex. antal medarbetarsamtal genomförda) visar om vi gör det som leder dit.</li>
      </ul>
      <p className="text-sm text-muted-foreground">
        Fastnar du – börja med den fråga du helst skulle vilja få svar på i höst. Nyckeltalet är svaret på den frågan.
      </p>
    </>
  );
}

// ---------- Innehåll: Aktiviteter ----------
function TextAktiviteter() {
  return (
    <>
      <p>
        En <strong>aktivitet</strong> är det konkreta arbete ni faktiskt ska göra under året för att nå
        verksamhetsmålet. Aktiviteterna är det som händer i vardagen – och det som gör målet möjligt.
      </p>
      <h3 className="font-sans text-sm font-bold uppercase tracking-wide">Så tar du fram bra aktiviteter</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li><strong>Utgå från nyckeltalet.</strong> Fråga: <em>vad måste vi faktiskt göra för att den här siffran ska röra sig?</em></li>
        <li><strong>Konkret och handlingsbar.</strong> En aktivitet ska gå att sätta i almanackan. "Förbättra samarbetet" är för luddigt – "Genomföra tre workshops med kundservice under Q1" går att göra.</li>
        <li><strong>Utsedd ansvarig.</strong> Varje aktivitet har en ägare. Utan ägare händer den inte.</li>
        <li><strong>Deadline.</strong> Sätt startdatum och senast klart. Undvik att lägga allt i december.</li>
        <li><strong>Rimlig mängd.</strong> Hellre 3–5 aktiviteter som blir gjorda än 15 som fastnar. Prioritera det som ger mest rörelse.</li>
        <li><strong>Sekvens.</strong> Vissa aktiviteter är förutsättningar för andra – ordna dem i rätt följd.</li>
        <li><strong>Följ upp löpande.</strong> Bocka av under året. Det som inte blir gjort ska antingen omplaneras eller strykas – inte tystas ner.</li>
      </ul>
    </>
  );
}
