import { useState } from "react";
import { Stycken } from "@/components/stycken";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { fragaEnkaten } from "@/lib/survey.functions";
import type { HyresgastAnalysSparad } from "@/lib/malverkstan";
import { cn } from "@/lib/utils";
import { ChevronDown, TrendingDown, TrendingUp } from "lucide-react";

type Spara = (a: HyresgastAnalysSparad) => void;

const tal = (v: string) => {
  const m = v.replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : Infinity;
};
export const rensaUtkast = (s: string) => s.replace(/^\s*utkast\s*:\s*/i, "");
const vaxla = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

/** Enkätfrågor som nyckeltal: en rad per fråga, svagast först, förklaring vid klick. */
export function EnkatSiffror({ analys, kanRedigera, spara }: { analys: HyresgastAnalysSparad; kanRedigera: boolean; spara: Spara }) {
  const vN = analys.valdaNyckeltal ?? [];
  const lista = [...(analys.nyckeltal ?? [])].sort((a, b) => tal(a.varde) - tal(b.varde));
  if (lista.length === 0) return <TomText />;
  return (
    <div className="space-y-3">
      <p className="font-sans text-sm text-muted-foreground">
        Svagaste resultaten ligger överst. Bocka i de frågor ni vill mäta. Resultatet blir utgångsvärde, målvärdet sätter ni själva.
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {lista.map((n) => {
          const vald = vN.includes(n.fraga);
          return (
            <li key={n.fraga} className={cn(vald && "bg-brand-red/5")}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <Checkbox
                    checked={vald}
                    disabled={!kanRedigera}
                    onClick={(e) => e.stopPropagation()}
                    onCheckedChange={() => spara({ ...analys, valdaNyckeltal: vaxla(vN, n.fraga) })}
                    aria-label={`Välj ${n.fraga}`}
                  />
                  <span className="min-w-0 flex-1 font-sans text-sm font-semibold">{n.fraga}</span>
                  <span className="w-16 text-right font-sans text-base font-bold tabular-nums">{n.varde}</span>
                  <span className="w-6">{trendPil(n.forandring)}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-3 pl-11 font-serif text-sm text-muted-foreground">
                  {n.kommentar}
                  {n.forandring && <span className="ml-1 font-sans text-xs">(förändring: {n.forandring})</span>}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Områdesutvecklingsplanens mål, hopfällda. */
export function EnkatPlan({ analys, kanRedigera, spara }: { analys: HyresgastAnalysSparad; kanRedigera: boolean; spara: Spara }) {
  const vP = analys.valdaPlan ?? [];
  const lista = analys.planMal ?? [];
  if (lista.length === 0) return <TomText plan />;
  return (
    <div className="space-y-3">
      <p className="font-sans text-sm text-muted-foreground">
        Bocka i de mål i planen som era verksamhetsmål ska bidra till. Klicka på ett mål för att se insatserna, de kan bli aktiviteter.
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {lista.map((p) => {
          const vald = vP.includes(p.mal);
          return (
            <li key={p.mal} className={cn(vald && "bg-brand-red/5")}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <Checkbox
                    checked={vald}
                    disabled={!kanRedigera}
                    onClick={(e) => e.stopPropagation()}
                    onCheckedChange={() => spara({ ...analys, valdaPlan: vaxla(vP, p.mal) })}
                    className="mt-0.5"
                    aria-label="Välj planmål"
                  />
                  <span className="min-w-0 flex-1 font-sans text-sm font-semibold">{rensaUtkast(p.mal)}</span>
                  {p.insatser.length > 0 && (
                    <span className="flex shrink-0 items-center gap-1 font-sans text-xs text-muted-foreground">
                      {p.insatser.length} insats{p.insatser.length > 1 ? "er" : ""}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                    </span>
                  )}
                </summary>
                {p.insatser.length > 0 && (
                  <ul className="list-disc space-y-0.5 px-4 pb-3 pl-16 font-serif text-sm text-muted-foreground">
                    {p.insatser.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                )}
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TomText({ plan }: { plan?: boolean }) {
  return (
    <p className="font-sans text-sm text-muted-foreground">
      {plan ? "Ingen områdesutvecklingsplan hittades för området." : "Inga siffror hämtade ännu."} Tryck{" "}
      <span className="font-semibold">Hämta igen</span> för att läsa underlaget på nytt.
    </p>
  );
}

const trendPil = (f: string | null) => {
  if (!f) return null;
  const neg = /^[-−]/.test(f.trim()) || /minsk|sjunk|lägre/i.test(f);
  const Ikon = neg ? TrendingDown : TrendingUp;
  return <Ikon className={cn("h-4 w-4", neg ? "text-status-red" : "text-status-green")} aria-label={neg ? "Sjunkande" : "Stigande"} />;
};

/** Teamet ställer egna frågor till enkäten. */
export function FragaEnkaten({
  omrade,
  valda = [],
  onVaxla,
  kanRedigera = false,
}: {
  omrade: string;
  valda?: { titel: string; varfor: string }[];
  onVaxla?: (f: { titel: string; varfor: string }) => void;
  kanRedigera?: boolean;
}) {
  const fn = useServerFn(fragaEnkaten);
  const [fraga, setFraga] = useState("");
  const [busy, setBusy] = useState(false);
  const [svar, setSvar] = useState<{ fraga: string; svar: string; ok: boolean }[]>([]);

  const stall = async (e: React.FormEvent) => {
    e.preventDefault();
    const f = fraga.trim();
    if (f.length < 2 || !omrade) return;
    setBusy(true);
    try {
      const r = await fn({ data: { omrade, fraga: f } });
      setSvar((s) => [{ fraga: f, svar: r.ok ? r.svar : r.fel, ok: r.ok }, ...s]);
      if (r.ok) setFraga("");
    } catch {
      setSvar((s) => [{ fraga: f, svar: "Det gick inte att läsa enkäten just nu. Försök igen om en stund.", ok: false }, ...s]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <p className="font-sans text-sm text-muted-foreground">
        Ställ egna frågor, till exempel "Hur har tryggheten utvecklats?" eller "Vad skriver hyresgästerna om städningen?". Svaren bygger bara på hyresgästenkäten. Får ni ett svar som är viktigt för målen kan ni bocka i det, så följer det med till målregistreringen precis som fokuspunkterna.
      </p>
      <p className="font-sans text-sm font-semibold">Svar från: {omrade}</p>
      <form onSubmit={stall} className="flex gap-2">
        <Input aria-label="Fråga till hyresgästenkäten" className="min-w-0" value={fraga} onChange={(e) => setFraga(e.target.value)} placeholder="Skriv er fråga…" maxLength={500} />
        <Button type="submit" disabled={busy || fraga.trim().length < 2 || !omrade}>
          {busy ? "Läser…" : "Fråga"}
        </Button>
      </form>
      {svar.map((s, i) => {
        const vald = valda.some((v) => v.titel === s.fraga);
        return (
          <div
            key={i}
            className={cn(
              "rounded-lg border bg-card p-4 transition-colors",
              vald ? "border-brand-red bg-brand-red/5" : "border-border",
            )}
          >
            <div className="font-sans text-sm font-semibold">{s.fraga}</div>
            <Stycken className="mt-1 font-serif text-sm leading-relaxed" text={s.svar} />
            {s.ok && onVaxla && kanRedigera && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 font-sans text-sm font-semibold text-brand-red">
                <Checkbox
                  checked={vald}
                  onCheckedChange={() => onVaxla({ titel: s.fraga, varfor: s.svar })}
                />
                {vald ? "Följer med till målregistreringen" : "Ta med det här till målregistreringen"}
              </label>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** Kompakt visning bredvid målformuläret. */
export function EnkatUnderlagRutor({ analys }: { analys: HyresgastAnalysSparad | null | undefined }) {
  if (!analys) return null;
  const n = (analys.nyckeltal ?? []).filter((x) => analys.valdaNyckeltal?.includes(x.fraga));
  const p = (analys.planMal ?? []).filter((x) => analys.valdaPlan?.includes(x.mal));
  if (n.length === 0 && p.length === 0) return null;
  return (
    <div className="mt-4 space-y-4">
      {n.length > 0 && (
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <div className="font-sans text-base font-bold text-brand-red">Nyckeltal från enkäten</div>
            <div className="font-sans text-xs text-muted-foreground">Utgångsvärden{analys.period ? `, ${analys.period}` : ""}</div>
          </div>
          <ul className="space-y-2 p-4">
            {n.map((x) => (
              <li key={x.fraga} className="flex items-baseline justify-between gap-2 font-sans text-sm">
                <span>{x.fraga}</span>
                <span className="shrink-0 font-bold">{x.varde}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {p.length > 0 && (
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <div className="font-sans text-base font-bold text-brand-red">Områdesutvecklingsplanen</div>
            <div className="font-sans text-xs text-muted-foreground">Mål och insatser att bidra till</div>
          </div>
          <ul className="space-y-3 p-4">
            {p.map((x) => (
              <li key={x.mal} className="font-sans text-sm">
                <div className="font-semibold">{rensaUtkast(x.mal)}</div>
                {x.insatser.length > 0 && (
                  <ul className="mt-0.5 list-disc pl-4 text-muted-foreground">
                    {x.insatser.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
