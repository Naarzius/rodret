import { useState } from "react";
import { ChevronDown, Info } from "lucide-react";

export function Forklaring() {
  const [oppen, setOppen] = useState(false);
  return (
    <div className="rounded-lg bg-card shadow-sm ring-1 ring-border">
      <button type="button" onClick={() => setOppen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left font-sans text-sm font-semibold">
        <Info className="h-4 w-4 shrink-0 text-muted-foreground" /> Vad är det här?
        <ChevronDown className={"ml-auto h-4 w-4 transition-transform " + (oppen ? "" : "-rotate-90")} />
      </button>
      {oppen && (
        <div className="space-y-3 px-4 pb-4">
          <p className="font-serif text-sm">
            Här ser du hur Organisationen:s hållbarhetsmått utvecklas, och hur många verksamhetsmål som arbetar mot dem. Måtten kommer från tre håll: kundenkäten hämtas automatiskt, några finns i Fastighetsutvecklingsplanen, och resten matas in en gång om året av den som äger måttet. Ett mått utan siffra betyder antingen att värdet inte lagts in ännu, eller att vi ännu inte börjat mäta det. Båda syns på korten.
          </p>
          <p className="font-serif text-sm">
            Måtten här uppdateras centralt av hållbarhetsansvariga, inte av enskilda chefer. Som chef väljer du hållbarhetsområde när du sätter ditt mål, och följer upp målet som vanligt. Siffrorna på den här sidan behöver du inte rapportera in.
          </p>
          <ul className="space-y-1 font-sans text-xs">
            <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-status-green" /> Har värden. Siffran och trenden visas.</li>
            <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-status-yellow" /> Går att mäta men värdet saknas. Någon behöver lägga in det.</li>
            <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/50" /> Vi har inte börjat mäta det här ännu.</li>
          </ul>
        </div>
      )}
    </div>
  );
}
