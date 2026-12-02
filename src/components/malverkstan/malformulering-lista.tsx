import { useState } from "react";
import { ChevronDown, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";

/** Listan som gås igenom i poddavsnitt 2. Öppnas när ni ska formulera målen. */
export const MALFORMULERING_PUNKTER: { rubrik: string; text: string }[] = [
  {
    rubrik: "Beskriv ett tillstånd, inte en aktivitet",
    text: "Målet ska beskriva hur det ser ut när ni är framme, inte vad ni ska göra på vägen.",
  },
  {
    rubrik: "Skriv det i nuläge, som om det redan hänt",
    text: "”Hyresgästerna får svar inom ett dygn” är tydligare än ”vi ska förbättra svarstiderna”.",
  },
  {
    rubrik: "Ta med ett från och ett till",
    text: "Utgå från var ni står idag och säg vart ni ska. Utan startpunkt går det inte att följa upp.",
  },
  {
    rubrik: "Bestäm hur ni vet att ni är framme",
    text: "En siffra, en mätning eller en tydlig iakttagelse. Räcker inte siffror, beskriv vad ni ska se.",
  },
  {
    rubrik: "Håll er till det ni själva rår över",
    text: "Målet ska gå att påverka med era egna resurser, beslut och arbetssätt.",
  },
  {
    rubrik: "Ett mål i taget",
    text: "Innehåller meningen ett ”och” är det ofta två mål. Dela upp dem.",
  },
  {
    rubrik: "Använd ord som alla förstår",
    text: "Inga förkortningar eller interna uttryck. En ny kollega ska förstå målet direkt.",
  },
  {
    rubrik: "Koppla målet till affärsplanen",
    text: "Vilket affärsmål bidrar ni till? Syns inte kopplingen är målet troligen fel prioriterat.",
  },
  {
    rubrik: "Tänk in hållbarheten",
    text: "Påverkar målet energi, avfall, inköp eller hyresgästernas vardag? Skriv in det.",
  },
];

export function MalformuleringLista({ defaultOppen = false }: { defaultOppen?: boolean }) {
  const [oppen, setOppen] = useState(defaultOppen);

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <button
        type="button"
        onClick={() => setOppen((v) => !v)}
        className="flex w-full items-center gap-2 text-left"
      >
        <ListChecks className="h-4 w-4 text-brand-red" />
        <span className="font-sans text-sm font-bold">
          Poddens lista: så formulerar ni ett bra mål
        </span>
        <ChevronDown
          className={cn("ml-auto h-4 w-4 transition-transform", oppen && "rotate-180")}
        />
      </button>
      {!oppen ? (
        <p className="mt-1.5 font-serif text-sm text-muted-foreground">
          Nio saker att tänka på, samma lista som gås igenom i poddavsnitt 2. Öppna den medan ni
          skriver.
        </p>
      ) : (
        <ol className="mt-3 grid gap-2.5 md:grid-cols-2">
          {MALFORMULERING_PUNKTER.map((p, i) => (
            <li key={p.rubrik} className="flex gap-3 rounded-lg border border-border bg-white p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-xs font-bold text-white">
                {i + 1}
              </span>
              <div>
                <div className="font-sans text-sm font-semibold">{p.rubrik}</div>
                <p className="mt-0.5 font-serif text-sm leading-relaxed text-muted-foreground">
                  {p.text}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
