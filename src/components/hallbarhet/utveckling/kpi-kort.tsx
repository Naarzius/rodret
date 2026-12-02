import { Database, PenLine, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formateraVarde, periodEtikett, trend, type KpiMeta, type KpiVarde } from "@/lib/hallbarhet-varden";
import { cn } from "@/lib/utils";
import { Sparkline } from "./sparkline";

export function kallRad(serie: KpiVarde[], k: KpiMeta): string {
  const s = serie[serie.length - 1];
  if (s) {
    if (s.kalla === "kundenkat") {
      const d = new Date(s.updated_at).toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
      return `Kundenkäten, uppdaterad ${d}`;
    }
    if (s.kalla === "fup") return `Fastighetsutvecklingsplanen, ${periodEtikett(s)}`;
    return `Inlagt manuellt ${periodEtikett(s)}`;
  }
  if (k.datakalla === "kundenkat") return "Hämtas automatiskt från kundenkäten varje natt. Inga värden har kommit in än.";
  if (k.datakalla === "fup") return "Finns i Fastighetsutvecklingsplanen. Behöver läggas in.";
  if (k.datakalla && k.datakalla !== "saknas") return "Matas in för hand. Någon behöver lägga in årets värde.";
  return "Ingen källa ännu";
}

export type KortTyp = "a" | "b" | "c";
export const kortTyp = (k: KpiMeta, harVarden: boolean): KortTyp => (harVarden ? "a" : k.mognad === "maste_byggas" ? "c" : "b");

export function KpiKort({ kpi, serie, helaObo, antalMatande, antalIOmradet, kanLaggaTill, onKlick, onLaggTill }: {
  kpi: KpiMeta; serie: KpiVarde[]; helaObo: boolean; antalMatande: number; antalIOmradet: number;
  kanLaggaTill: boolean; onKlick: () => void; onLaggTill: () => void;
}) {
  const sista = serie[serie.length - 1];
  const forra = serie[serie.length - 2];
  const t = trend(serie, kpi.riktning);
  const typ = kortTyp(kpi, !!sista);
  const bench = [...serie].reverse().find((v) => v.benchmark != null)?.benchmark;
  const kundenkat = sista?.kalla === "kundenkat" || (!sista && kpi.datakalla === "kundenkat");

  const prick = typ === "a" ? "bg-status-green" : typ === "b" ? "bg-status-yellow" : "bg-muted-foreground/40";
  const trendFarg = t.trend === "battre" ? "var(--status-green)" : t.trend === "samre" ? "var(--brand-red)" : t.trend === "oforandrad" ? "var(--status-yellow)" : "var(--muted-foreground)";

  return (
    <div role="button" tabIndex={0} onClick={onKlick} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onKlick()}
      className={cn(
        "flex h-full cursor-pointer flex-col rounded-xl border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        typ === "c" ? "border-dashed border-border" : "border-border",
      )}>
      <div className="flex items-start gap-2">
        <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", prick)} aria-hidden />
        <p className="line-clamp-2 min-h-10 font-sans text-sm font-semibold leading-5 text-foreground" title={kpi.text}>{kpi.text}</p>
      </div>

      <div className="mt-5 min-h-24">
        {typ === "a" && sista ? (
          <>
            <div className="flex items-baseline gap-1.5">
              <span className="font-sans text-[2.5rem] font-extrabold leading-none tracking-tight tabular-nums">{formateraVarde(sista.varde, kpi.enhet_for_varde)}</span>
              {kpi.enhet_for_varde && !["procent", "kr", "st"].includes(kpi.enhet_for_varde) && (
                <span className="font-sans text-sm font-medium text-foreground/60">{kpi.enhet_for_varde}</span>
              )}
            </div>
            <p className="mt-1.5 font-sans text-xs text-foreground/60">
              Senaste värde, {periodEtikett(sista)}{helaObo && " · Hela organisationen"}
            </p>

            <div className="mt-5 grid grid-cols-2 border-y border-border">
              <Stat etikett={forra ? `Sedan ${periodEtikett(forra)}` : "Förändring"} {...trendStat(t, kpi.enhet_for_varde)} />
              <div className="border-l border-border pl-4">
                <Stat etikett="Mot branschsnitt" {...benchStat(sista.varde, bench, kpi)} />
              </div>
            </div>

            <div className="mt-3 h-16"><Sparkline serie={serie} farg={trendFarg} /></div>
          </>
        ) : (
          <span className="font-serif text-sm text-foreground/80">
            {typ === "b" ? "Inget värde registrerat ännu" : "Det här måttet har vi inte börjat mäta"}
          </span>
        )}
      </div>

      <div className="mt-auto space-y-1.5 border-t border-border pt-3 font-sans text-xs">
        {typ !== "c" ? (
          <>
            <p className={cn("flex items-start gap-1.5", kundenkat ? "font-semibold text-brand-teal" : "text-foreground/70")}>
              {kundenkat ? <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <PenLine className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span>{kallRad(serie, kpi)}</span>
            </p>
            <p className={cn("flex items-center gap-1.5", antalMatande > 0 ? "font-semibold text-foreground" : "text-foreground/70")}>
              <Target className="h-3.5 w-3.5 shrink-0" />
              {antalMatande > 0 ? `${antalMatande} mål mäter det här` : "Inga mål mäter det här ännu"}
            </p>
          </>
        ) : (
          <p className="text-foreground/70">{antalIOmradet > 0 ? `Men ${antalIOmradet} mål arbetar mot det här området` : "Inga mål arbetar mot området ännu"}</p>
        )}
        {typ === "b" && kanLaggaTill && (
          <Button size="sm" variant="outline" className="mt-1 w-full" onClick={(e) => { e.stopPropagation(); onLaggTill(); }}>Lägg till värde</Button>
        )}
      </div>
    </div>
  );
}

type Ton = "bra" | "neutral" | "dalig" | "ingen";
const TON: Record<Ton, string> = { bra: "text-status-green", dalig: "text-brand-red", neutral: "text-foreground", ingen: "text-foreground/40" };
const PRICK: Record<Ton, string> = { bra: "bg-status-green", dalig: "bg-brand-red", neutral: "bg-status-yellow", ingen: "bg-muted-foreground/30" };

function Stat({ etikett, varde, under, ton }: { etikett: string; varde: string; under?: string; ton: Ton }) {
  return (
    <div className="py-3 pr-2 font-sans">
      <div className="text-[11px] font-medium text-foreground/60">{etikett}</div>
      <div className={cn("mt-1 flex items-center gap-1.5 text-lg font-bold leading-tight tabular-nums", TON[ton])}>
        {ton !== "ingen" && <span className={cn("h-2 w-2 rounded-full", PRICK[ton])} aria-hidden />}
        {varde}
      </div>
      {under && <div className="mt-0.5 text-[11px] text-foreground/60">{under}</div>}
    </div>
  );
}

function trendStat(t: ReturnType<typeof trend>, enhet: string | null) {
  if (t.trend === "okand" || t.diff == null) return { varde: "–", under: "Behöver två värden", ton: "ingen" as Ton };
  const tal = Math.abs(t.diff).toLocaleString("sv-SE", { maximumFractionDigits: 1 });
  if (t.trend === "oforandrad") return { varde: "±0", under: "Oförändrat", ton: "neutral" as Ton };
  return {
    varde: `${t.diff > 0 ? "+" : "−"}${tal}${enhet === "procent" ? " p.e." : ""}`,
    under: t.trend === "battre" ? "Bättre" : "Sämre",
    ton: (t.trend === "battre" ? "bra" : "dalig") as Ton,
  };
}

function benchStat(varde: number, bench: number | null | undefined, kpi: KpiMeta) {
  if (bench == null) return { varde: "–", under: "Inget snitt", ton: "ingen" as Ton };
  const pct = bench !== 0 ? ((varde - bench) / Math.abs(bench)) * 100 : 0;
  const snitt = `Snitt ${formateraVarde(bench, kpi.enhet_for_varde)}`;
  if (Math.abs(pct) < 1) return { varde: "I nivå", under: snitt, ton: "neutral" as Ton };
  const bra = (varde < bench) === (kpi.riktning === "lagre_battre");
  return { varde: `${pct > 0 ? "+" : "−"}${Math.abs(pct).toLocaleString("sv-SE", { maximumFractionDigits: 0 })} %`, under: `${bra ? "Bättre" : "Sämre"} · ${snitt}`, ton: (bra ? "bra" : "dalig") as Ton };
}
