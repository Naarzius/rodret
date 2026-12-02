import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HallbarhetsKpi, HallbarhetsOmrade } from "@/lib/hallbarhet";
import { DATAKALLA_ETIKETT, MOGNAD_ETIKETT, MOGNAD_ORDNING, NIVA_ETIKETT } from "@/lib/hallbarhet-etiketter";
import { MognadEtikett } from "./mognad-etikett";
import { cn } from "@/lib/utils";

export function KpiTabell({ omraden, kpi }: { omraden: HallbarhetsOmrade[]; kpi: HallbarhetsKpi[] }) {
  const [omrade, setOmrade] = useState("alla");
  const [niva, setNiva] = useState("alla");
  const [mognad, setMognad] = useState("alla");
  const rader = kpi.filter((k) => (omrade === "alla" || k.omrade_id === omrade) && (niva === "alla" || k.niva === niva) && (mognad === "alla" || k.mognad === mognad));
  const grupper = [...omraden]
    .sort((a, b) => a.sortering - b.sortering)
    .map((o) => ({ o, lista: rader.filter((k) => k.omrade_id === o.id).sort((a, b) => a.sortering - b.sortering) }))
    .filter((g) => g.lista.length);

  const ejSatt = <span className="italic text-muted-foreground/70">ej satt</span>;

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Filter value={omrade} onChange={setOmrade} placeholder="Alla områden"
            val={omraden.filter((o) => kpi.some((k) => k.omrade_id === o.id)).map((o) => [o.id, o.namn])} />
          <Filter value={niva} onChange={setNiva} placeholder="Alla nivåer" val={Object.entries(NIVA_ETIKETT)} />
          <Filter value={mognad} onChange={setMognad} placeholder="All mognad" val={MOGNAD_ORDNING.map((m) => [m, MOGNAD_ETIKETT[m]])} />
          <span className="ml-auto text-xs text-muted-foreground">{rader.length} av {kpi.length} mått</span>
        </div>

        {grupper.length === 0 && <p className="text-sm text-muted-foreground">Inga mått matchar filtren.</p>}

        {grupper.map(({ o, lista }) => (
          <section key={o.id}>
            <div className="mb-1 flex items-center gap-2 border-b border-border pb-2">
              <span className={cn("h-4 w-1.5 rounded-full", o.spar === "klimat" ? "bg-status-green" : "bg-brand-teal")} />
              <h4 className="font-sans text-sm font-bold">{o.namn}</h4>
              <span className="text-xs text-muted-foreground">{lista.length} mått</span>
            </div>
            <ul className="divide-y divide-border/60">
              {lista.map((k) => (
                <li key={k.id} className="flex items-start gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {k.text}
                      {k.niva !== "ledning" && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 align-middle text-[10px] font-semibold text-foreground/70">{NIVA_ETIKETT[k.niva]}</span>
                      )}
                    </p>
                    {k.kalla_detalj && <p className="mt-0.5 text-xs text-muted-foreground">{k.kalla_detalj}</p>}
                    <p className="mt-1 text-xs text-foreground/70">
                      <span className="text-muted-foreground">Källa:</span> {k.datakalla ? DATAKALLA_ETIKETT[k.datakalla] : ejSatt}
                      <span className="mx-2 text-border">|</span>
                      <span className="text-muted-foreground">Frekvens:</span> {k.frekvens ?? ejSatt}
                      <span className="mx-2 text-border">|</span>
                      <span className="text-muted-foreground">Ägare:</span> {k.agare ?? ejSatt}
                    </p>
                  </div>
                  <MognadEtikett mognad={k.mognad} className="mt-0.5" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

function Filter({ value, onChange, placeholder, val }: { value: string; onChange: (v: string) => void; placeholder: string; val: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-48 text-xs"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="alla">{placeholder}</SelectItem>
        {val.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
