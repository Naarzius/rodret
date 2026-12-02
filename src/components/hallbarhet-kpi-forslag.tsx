import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { talUrText } from "@/lib/hallbarhet-etiketter";
import { fetchHallbarhetsKpi, hallbarhetQuery, type HallbarhetsKpi } from "@/lib/hallbarhet";

/** Välj ett enda mått att föreslå: finns idag med värde, finns idag, går att få fram. */
function valjHuvud(lista: HallbarhetsKpi[]): HallbarhetsKpi | null {
  return (
    lista.find((k) => k.mognad === "mats_idag" && k.utgangsvarde) ??
    lista.find((k) => k.mognad === "mats_idag") ??
    lista.find((k) => k.mognad === "gar_att_mata") ??
    null
  );
}

/** Ett föreslaget mått för valt socialt hållbarhetsområde. Resten bakom en länk. */
export function HallbarhetKpiForslag({
  omradeIds, enhetNiva, befintliga, onLaggTill,
}: { omradeIds: string[]; enhetNiva: number | null; befintliga: string[]; onLaggTill: (namn: string, utgangsvarde: string | null, kpiId: string) => void }) {
  const omr = useQuery(hallbarhetQuery);
  const valt = omr.data?.find((o) => omradeIds.includes(o.id) && o.spar === "social");
  const omradeId = valt?.id ?? null;
  const kpi = useQuery({
    queryKey: ["hallbarhets-kpi", omradeId],
    queryFn: () => fetchHallbarhetsKpi(omradeId!),
    enabled: !!omradeId,
  });
  const [visaFler, setVisaFler] = useState(false);
  const [visaStod, setVisaStod] = useState(false);
  if (!valt || !kpi.data?.length) return null;

  const niva = (enhetNiva ?? 4) <= 3 ? "ledning" : "enhet";
  const egna = kpi.data.filter((k) => k.niva === niva);
  const stod = kpi.data.filter((k) => k.niva === "stod");
  const huvud = valjHuvud(egna) ?? valjHuvud(stod);
  const har = new Set(befintliga.map((b) => b.trim().toLowerCase()));
  const lagg = (k: HallbarhetsKpi) => onLaggTill(k.text, talUrText(k.utgangsvarde), k.id);
  const tillagd = (k: HallbarhetsKpi) => har.has(k.text.toLowerCase());

  if (!huvud) {
    return (
      <div className="rounded-lg border border-border bg-muted/25 p-4">
        <p className="font-sans text-sm font-semibold">Det här området mäter vi inte ännu</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Organisationen håller på att bygga upp mätningen för {valt.namn.toLowerCase()}. Sätt gärna målet ändå, och beskriv själva hur ni vet att ni lyckats.
        </p>
      </div>
    );
  }

  const ovriga = egna.filter((k) => k.id !== huvud.id);
  const ovrigaStod = stod.filter((k) => k.id !== huvud.id);

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-brand-teal/30 bg-muted/25 p-4">
        <p className="font-sans text-sm font-semibold">Så mäter vi {valt.namn.toLowerCase()} på Organisationen</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Förslag från Organisationen:s hållbarhetsmått, eftersom ni valt {valt.namn.toLowerCase()} i steg 1.</p>
        <p className="mt-2 font-serif text-base">{huvud.text}</p>
        {huvud.utgangsvarde && (
          <p className="mt-1 text-sm text-muted-foreground">
            Hos er: {huvud.utgangsvarde}.{huvud.benchmark && ` Snittet i branschen är ${huvud.benchmark}.`}
          </p>
        )}
        <Button type="button" size="sm" className="mt-3" disabled={tillagd(huvud)} onClick={() => lagg(huvud)}>
          {tillagd(huvud) ? "Måttet är tillagt" : "Använd det här måttet"}
        </Button>
      </div>

      {(ovriga.length > 0 || ovrigaStod.length > 0) && (
        <button type="button" onClick={() => setVisaFler((v) => !v)}
          className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Vill ni mäta något annat? {visaFler ? "Dölj förslagen" : "Visa fler förslag"}
        </button>
      )}

      {visaFler && (
        <div className="space-y-2">
          <ul className="divide-y divide-border/60">{ovriga.map((k) => <Rad key={k.id} k={k} tillagd={tillagd(k)} onLagg={() => lagg(k)} />)}</ul>
          {ovrigaStod.length > 0 && (
            <div>
              <button type="button" onClick={() => setVisaStod((v) => !v)}
                className="flex items-center gap-1 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground">
                <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (visaStod ? "" : "-rotate-90")} />
                Fler mått för den som vill gräva djupare
              </button>
              {visaStod && <ul className="mt-1 divide-y divide-border/60">{ovrigaStod.map((k) => <Rad key={k.id} k={k} tillagd={tillagd(k)} onLagg={() => lagg(k)} />)}</ul>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Rad({ k, tillagd, onLagg }: { k: HallbarhetsKpi; tillagd: boolean; onLagg: () => void }) {
  return (
    <li className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm">
        {k.text}
        {k.mognad === "maste_byggas" && <span className="ml-2 text-xs text-muted-foreground">(saknas)</span>}
      </span>
      <Button type="button" size="sm" variant="ghost" className="h-7 shrink-0" disabled={tillagd} onClick={onLagg}>
        <Plus className="mr-1 h-3.5 w-3.5" /> Lägg till
      </Button>
    </li>
  );
}
