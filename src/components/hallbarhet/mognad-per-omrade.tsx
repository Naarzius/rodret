import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { HallbarhetsKpi, HallbarhetsOmrade } from "@/lib/hallbarhet";
import { MOGNAD_ETIKETT, MOGNAD_FARG, MOGNAD_ORDNING } from "@/lib/hallbarhet-etiketter";
import { cn } from "@/lib/utils";

export function MognadPerOmrade({ omraden, kpi }: { omraden: HallbarhetsOmrade[]; kpi: HallbarhetsKpi[] }) {
  const medKpi = omraden.filter((o) => kpi.some((k) => k.omrade_id === o.id));
  const [oppna, setOppna] = useState<Set<string>>(new Set());
  const vaxla = (id: string) => setOppna((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sans text-2xl font-bold">Mognad per hållbarhetsområde</h2>
        <div className="flex flex-wrap gap-4 text-xs text-foreground/80">
          {MOGNAD_ORDNING.map((m) => (
            <span key={m} className="flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", MOGNAD_FARG[m].fyll)} />
              {MOGNAD_ETIKETT[m]}
            </span>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {(["klimat", "social"] as const).map((spar) => {
          const k = spar === "klimat";
          const oms = medKpi.filter((o) => o.spar === spar);
          if (!oms.length) return null;
          const antal = kpi.filter((x) => oms.some((o) => o.id === x.omrade_id)).length;
          return (
            <div key={spar} className={cn("overflow-hidden rounded-2xl border-2", k ? "border-status-green/40 bg-status-green/[0.04]" : "border-brand-teal/40 bg-brand-teal/[0.04]")}>
              <div className={cn("flex items-center justify-between gap-3 px-5 py-3", k ? "bg-status-green/10" : "bg-brand-teal/10")}>
                <h3 className={cn("font-sans text-xl font-bold", k ? "text-status-green" : "text-brand-teal")}>{k ? "Klimat" : "Social hållbarhet"}</h3>
                <span className="text-sm font-medium text-foreground/70">{antal} KPI:er</span>
              </div>
              <div className="space-y-3 p-4">
                {oms.map((o) => {
                  const egna = kpi.filter((x) => x.omrade_id === o.id);
                  const mats = egna.filter((x) => x.mognad === "mats_idag").length;
                  const oppen = oppna.has(o.id);
                  return (
                    <div key={o.id} className={cn("group rounded-xl border bg-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md", oppen ? "border-primary/40 shadow-sm" : "border-border")}>
                      <button type="button" onClick={() => vaxla(o.id)} aria-expanded={oppen}
                        className="block w-full cursor-pointer rounded-xl p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                      <span className="mb-2 flex w-full items-center justify-between gap-2">
                        <span className="flex flex-wrap items-center gap-2 font-sans text-base font-bold">
                          {o.namn}
                          {mats === 0 && <span className="rounded-full bg-brand-red-soft px-2 py-0.5 text-[11px] font-semibold text-brand-red">Inget mäts idag</span>}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                          {oppen ? "Dölj" : "Visa"} {egna.length} KPI:er
                          <ChevronDown className={cn("h-4 w-4 transition-transform", oppen ? "" : "-rotate-90")} />
                        </span>
                      </span>
                      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                        {MOGNAD_ORDNING.map((m) => {
                          const n = egna.filter((x) => x.mognad === m).length;
                          return n ? (
                            <div key={m} className={MOGNAD_FARG[m].fyll} style={{ width: `${(n / egna.length) * 100}%` }}
                              title={`${MOGNAD_ETIKETT[m]}: ${n}`} />
                          ) : null;
                        })}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground/80">
                        {MOGNAD_ORDNING.map((m) => {
                          const n = egna.filter((x) => x.mognad === m).length;
                          return (
                            <span key={m} className={cn("flex items-center gap-1.5", n === 0 && "text-muted-foreground")}>
                              <span className={cn("h-2 w-2 rounded-full", MOGNAD_FARG[m].fyll, n === 0 && "opacity-30")} />
                              <strong className="font-bold">{n}</strong> {MOGNAD_ETIKETT[m].toLowerCase()}
                            </span>
                          );
                        })}
                      </div>
                      </button>
                      {oppen && (
                        <ul className="mx-4 mb-4 space-y-3 border-t border-border pt-3">
                          {MOGNAD_ORDNING.flatMap((m) => egna.filter((x) => x.mognad === m)).map((x) => (
                            <li key={x.id} className="flex items-start gap-2 text-sm">
                              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", MOGNAD_FARG[x.mognad].fyll)} />
                              <span className="flex-1">{x.text}</span>
                              <span className={cn("shrink-0 text-xs font-semibold", MOGNAD_FARG[x.mognad].text)}>{MOGNAD_ETIKETT[x.mognad]}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {medKpi.length < omraden.length && (
        <p className="text-xs text-muted-foreground">
          Områden utan KPI:er visas inte här. KPI:er läggs till under Administration, Hållbarhet och KPI:er.
        </p>
      )}
    </div>
  );
}
