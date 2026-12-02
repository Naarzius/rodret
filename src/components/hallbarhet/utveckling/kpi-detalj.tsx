import { Link } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { HallbarhetsOmrade } from "@/lib/hallbarhet";
import { serie as byggSerie, type KpiMeta, type KpiVarde } from "@/lib/hallbarhet-varden";
import { cn } from "@/lib/utils";
import { Linjegraf } from "./linjegraf";
import { Nedbrytning } from "./nedbrytning";
import { kallRad } from "./kpi-kort";

export type UtvMal = { id: string; titel: string; enhetNamn: string; ar: number };

export function KpiDetalj({ kpi, omrade, serie, bolagSerie, varden, profiler, matande, ovriga, onStang }: {
  kpi: KpiMeta | null; omrade: HallbarhetsOmrade | null; serie: KpiVarde[]; bolagSerie: KpiVarde[];
  varden: KpiVarde[]; profiler: { enhet_id: string; namn: string }[];
  matande: UtvMal[]; ovriga: UtvMal[]; onStang: () => void;
}) {
  const sista = serie[serie.length - 1];
  const rader = kpi ? profiler.map((p) => {
    const s = byggSerie(varden, kpi.id, "forvaltningsomrade", p.enhet_id);
    return { namn: p.namn, varde: s.length ? s[s.length - 1].varde : null };
  }) : [];
  const flera = rader.filter((r) => r.varde != null).length > 1;
  const info = kpi ? [
    kallRad(serie, kpi),
    kpi.frekvens && `Mäts ${kpi.frekvens.toLowerCase()}`,
    kpi.agare && `Ägare: ${kpi.agare}`,
    sista && `Senast uppdaterad ${new Date(sista.updated_at).toLocaleDateString("sv-SE")}`,
  ].filter(Boolean) : [];

  return (
    <Sheet open={!!kpi} onOpenChange={(o) => !o && onStang()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {kpi && (
          <div className="space-y-6">
            <SheetHeader className="text-left">
              {omrade && (
                <p className={cn("font-sans text-xs font-bold uppercase tracking-wide", omrade.spar === "klimat" ? "text-status-green" : "text-brand-teal")}>{omrade.namn}</p>
              )}
              <SheetTitle className="font-sans text-xl">{kpi.text}</SheetTitle>
            </SheetHeader>

            {serie.length > 0 ? (
              <section>
                <Linjegraf serie={serie} jamforelse={bolagSerie} />
                <p className="mt-2 font-sans text-xs text-muted-foreground">{info.join(" · ")}{bolagSerie.length > 0 && " · prickad linje visar hela Organisationen"}</p>
              </section>
            ) : (
              <section className="rounded-lg border border-border bg-muted/25 p-4">
                <p className="font-serif text-sm">
                  {kpi.mognad === "maste_byggas" ? "Det här måttet har vi inte börjat mäta. Organisationen behöver först bestämma hur siffran ska tas fram." : "Det går att få fram siffran, men ingen har registrerat något värde ännu."}
                </p>
                {kpi.kommentar && <p className="mt-2 text-sm text-muted-foreground">Det här krävs: {kpi.kommentar}</p>}
              </section>
            )}

            {flera && (
              <section>
                <h3 className="mb-3 font-sans text-sm font-bold">Per förvaltningsområde</h3>
                <Nedbrytning matt={kpi} rader={rader} bolag={bolagSerie.length ? bolagSerie[bolagSerie.length - 1] : null} />
              </section>
            )}

            <MalLista rubrik="Mål som mäter det här" mal={matande} tom="Inga mål mäter det här ännu." />
            <MalLista rubrik={`Övriga mål inom ${omrade?.namn.toLowerCase() ?? "området"}`} mal={ovriga} tom="Inga andra mål arbetar mot området." />

            <p className="border-l-2 border-brand-red pl-3 font-serif text-sm">
              Målen och måttet är två delar av samma bild, men sambandet går inte att räkna ut. Läs dem bredvid varandra.
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MalLista({ rubrik, mal, tom }: { rubrik: string; mal: UtvMal[]; tom: string }) {
  return (
    <section>
      <h3 className="mb-2 font-sans text-sm font-bold">{rubrik}</h3>
      {mal.length === 0 ? <p className="text-sm text-muted-foreground">{tom}</p> : (
        <ul className="divide-y divide-border/60 rounded-lg border border-border/60">
          {mal.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <Link to="/mal/$malId" params={{ malId: m.id }} className="text-sm font-medium hover:text-primary hover:underline">{m.titel}</Link>
              <span className="shrink-0 text-xs text-muted-foreground">{m.enhetNamn} · {m.ar}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
