import { useState } from "react";
import { ChevronDown, ChevronRight, Compass } from "lucide-react";
import { PassTimer } from "@/components/malverkstan/pass-timer";
import { Button } from "@/components/ui/button";
import { NivaVagledning } from "@/components/malverkstan/niva-vagledning";

export type StegPedagogik = {
  fraga: string;
  varfor: string;
  tid: string;
  minuter: number;
  facilitator: string;
};

/** Pedagogiken för samtliga steg, samlad på ett ställe. */
export const STEG_PEDAGOGIK: Record<number, StegPedagogik> = {

  0: {
    fraga: "Vilka är med i rummet?",
    tid: "10 min",
    minuter: 10,
    varfor:
      "Målen blir bara så bra som samtalet i rummet. Börja med att bestämma vilka som är med. När ni lämnar steget vet ni vilka som formar enhetens mål idag.",
    facilitator:
      "Säg tydligt att dagen handlar om att forma enhetens mål tillsammans, inte om att godkänna dina. Fallgrop: att bara chefen pratar de första tjugo minuterna, då sätter du tonen för hela dagen.",
  },
  2: {
    fraga: "Nuläge: var står vi idag?",
    tid: "30 min",
    minuter: 30,
    varfor:
      "Vad fungerar bra och vilka återkommande utmaningar påverkar er förmåga att bidra till affärsmålen? Beskriv enhetens verksamhet som helhet, inte en lista med enskilda åtgärder.",
    facilitator:
      "Läs vägledningen om enhetens större bild tillsammans innan alla skriver egna inspel. Hjälp sedan gruppen att hitta återkommande mönster: vad säger vardagsexemplen om vår förmåga att klara uppdraget och bidra till affärsmålen? Ta personärenden och individuella arbetsmiljöfrågor vidare i rätt forum – de är viktiga, men hör inte till målunderlaget. Låt alla komma till tals innan ni skriver den gemensamma texten.",
  },
  3: {
    fraga: "Önskat läge: vart vill vi om ett år?",
    tid: "30 min",
    minuter: 30,
    varfor:
      "Vilken övergripande förändring vill ni se, och vad ska bli bättre för dem er verksamhet finns till för? Beskriv ett önskat resultat som bidrar till affärsmålen, inte en lista med saker att göra.",
    facilitator:
      "Påminn om enhetens uppdrag och affärsmålen. Hjälp gruppen att skilja önskade resultat från enskilda åtgärder: vad ska bli bättre för hyresgästerna eller de enheter vi stödjer? Lyft vardagsexemplen till en gemensam bild av verksamheten. Ni behöver inte formulera färdiga mål eller bestämma aktiviteter redan här.",
  },
  4: {
    fraga: "Förflyttningen: hur tar vi oss dit?",
    tid: "30 min",
    minuter: 30,
    varfor:
      "Nu ställer ni nuläget bredvid önskat läge och tittar på gapet. Vad behöver faktiskt göras för att ta er dit? När ni lämnar steget har ni en lista med aktiviteter att jobba vidare med.",
    facilitator:
      "Låt gruppen först säga vad de själva ser i gapet, ta AI-förslagen därefter. Plocka in det ni tror på i Registrera verksamhetsmål och släng resten. Fallgrop: att ta listan rakt av utan att pröva den mot verkligheten.",
  },
  5: {
    fraga: "Vilka affärsmål kan vi påverka?",
    tid: "45 min",
    minuter: 45,
    varfor:
      "Era mål ska bidra till det Organisationen vill. Gå igenom affärsmålen, sålla bort det ni inte rår över och gräv i det ni faktiskt kan påverka. När ni lämnar steget vet ni vilka affärsmål som är era.",
    facilitator:
      "Läs affärsmålet högt, låt gruppen svara på påverkansfrågan gemensamt. Var generös med ”Vi påverkar inte alls”, det är bättre att göra tre mål ordentligt än tretton ytligt. Fallgrop: att kryssa i allt av pliktkänsla.",
  },
  6: {
    fraga: "Vad säger hyresgästerna?",
    tid: "20 min",
    minuter: 20,
    varfor:
      "Hyresgästenkäten visar hur det faktiskt upplevs ute i området. Rodret hämtar resultatet från Enkätkällan och lyfter det hyresgästerna tycker behöver bli bättre. När ni lämnar steget vet ni vad hyresgästerna vill att ni fokuserar på.",
    facilitator:
      "Läs sammanfattningen högt och fråga: känner vi igen oss? Välj hellre tre punkter ni tror på än alla. Fallgrop: att bortförklara det hyresgästerna säger.",
  },
  1: {
    fraga: "Nu lyssnar vi in oss",
    tid: "20 min",
    minuter: 20,
    varfor:
      "Två korta avsnitt: en påminnelse om helheten i affärsplanen och tips på hur man formulerar bra mål. Sedan är ni redo att skriva.",
    facilitator:
      "Sätt på högtalarna, gärna med fika. Efter avsnitten: fråga vad som fastnade. Fallgrop: att hoppa över pausen och gå direkt på uppgiften.",
  },
  7: {
    fraga: "Formulera era verksamhetsmål",
    tid: "60 min",
    minuter: 60,
    varfor:
      "Nu samlar ni ihop dagen. Rodret visar era fokusområden utifrån nuläget, önskat läge, affärsmålen och hyresgästerna. Utifrån dem formulerar ni de mål ni valt att lyfta, i skarpt läge. När ni lämnar steget är målen överförda till Planera verksamheten.",
    facilitator:
      "Välj tillsammans vilka fokusområden ni vill sätta mål inom innan någon börjar skriva. Håll tillbaka din egen åsikt. Fallgrop: att skriva mål som egentligen är aktiviteter.",
  },
};

export function StegIntro({
  steg,
  gorSaHar,
}: {
  steg: number;
  /** Punkterna under "Gör så här", bakas in i samma box. */
  gorSaHar?: string[];
}) {
  const p = STEG_PEDAGOGIK[steg];
  const [oppen, setOppen] = useState(false);
  if (!p) return null;

  return (
    <div className="mb-5 rounded-xl border border-border bg-gradient-to-br from-muted/60 to-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-sans text-3xl font-bold text-brand-red">{p.fraga}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-2.5 py-1 font-hand text-xs text-muted-foreground shadow-sm">
            {p.tid}
          </span>
          <PassTimer minuter={p.minuter} />
        </div>
      </div>

      <p className="mt-2 max-w-3xl font-serif text-sm leading-relaxed text-muted-foreground">
        {p.varfor}
      </p>
      {(steg === 2 || steg === 3) && (
        <div className="mt-4 border-t border-border pt-4">
          <NivaVagledning />
        </div>
      )}

      {gorSaHar && gorSaHar.length > 0 && (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="font-sans text-base font-bold">Gör så här</h3>
          <ol className="mt-2 space-y-2">
            {gorSaHar.map((t, i) => (
              <li key={i} className="flex gap-3 font-serif text-sm leading-relaxed">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-xs font-bold text-white">
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </div>
      )}

      <Button
        type="button"
        variant="ghost"
        aria-expanded={oppen}
        onClick={() => setOppen((v) => !v)}
        className="mt-3 h-auto min-h-11 justify-start gap-1.5 whitespace-normal px-0 text-left font-sans text-sm font-semibold text-brand-red"
      >
        {oppen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <Compass className="h-4 w-4" />
        Till dig som leder passet
      </Button>
      {oppen && (
        <p className="mt-2 max-w-3xl rounded-lg border-l-4 border-brand-red/60 bg-white p-3 font-serif text-sm leading-relaxed">
          {p.facilitator}
        </p>
      )}
    </div>
  );
}

