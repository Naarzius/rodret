import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "@/lib/riskunderlag";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Loader2, Check, ChevronDown, CalendarClock, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { foreslaKontrollmoment } from "@/lib/kontrollforslag.functions";
import type { Kontrollforslag } from "@/lib/kontrollforslag";
import { nyttKontrollUtkast, type KontrollUtkast } from "@/lib/kontrollutkast";
import { FREKVENS_LABEL } from "@/lib/internkontroll";
import { rikTextTillPlain } from "@/lib/rik-text";

type Risk = { titel: string; riskomrade: string; beskrivning: string; orsak: string; konsekvens: string; sannolikhet: number | null; konsekvensVarde: number | null };

export function KontrollForslagPanel({ enhetId, risk, onValj }: { enhetId: string; risk: Risk; onValj: (k: KontrollUtkast[]) => void }) {
  const hamta = useServerFn(foreslaKontrollmoment);
  const [forslag, setForslag] = useState<Kontrollforslag[] | null>(null);
  const [valda, setValda] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [fel, setFel] = useState<string | null>(null);
  const [tillagda, setTillagda] = useState(0);
  const [oppna, setOppna] = useState<Set<number>>(new Set());
  const harRisk = riskTillrackligtBeskriven({ titel: risk.titel, beskrivning: rikTextTillPlain(risk.beskrivning), orsak: rikTextTillPlain(risk.orsak), konsekvens: rikTextTillPlain(risk.konsekvens) });

  const kor = async () => {
    setBusy(true); setFel(null);
    try {
      const f = await hamta({ data: {
        enhetId, titel: risk.titel, riskomrade: risk.riskomrade || undefined,
        beskrivning: rikTextTillPlain(risk.beskrivning), orsak: rikTextTillPlain(risk.orsak), konsekvens: rikTextTillPlain(risk.konsekvens),
        sannolikhet: risk.sannolikhet, konsekvensVarde: risk.konsekvensVarde,
      } });
      setForslag(f); setValda(new Set()); setTillagda(0); setOppna(new Set());
    } catch (e) {
      setFel(e instanceof Error ? e.message : "Förslagen kunde inte tas fram.");
    } finally { setBusy(false); }
  };

  const taMed = () => {
    if (!forslag) return;
    const nya = [...valda].sort().map((i) => forslag[i]!).map((f) => ({
      ...nyttKontrollUtkast(), namn: f.namn, beskrivning: f.beskrivning, metod: f.metod, frekvens: f.frekvens, ansvarig: null,
    }));
    onValj(nya);
    setTillagda(nya.length);
    setForslag((all) => all?.filter((_, i) => !valda.has(i)) ?? null);
    setValda(new Set());
    setOppna(new Set());
  };

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="font-sans text-sm font-semibold">Få förslag på kontrollmoment</p>
          <p className="text-xs text-muted-foreground">
            Rodret läser risken du har beskrivit och föreslår kontrollmoment. Välj de som passar. Du kan ändra dem efteråt och väljer själv kontrollansvarig.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={kor} disabled={busy || !harRisk || !enhetId}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {forslag ? "Ta fram nya förslag" : "Föreslå kontrollmoment"}
        </Button>
      </div>
      {!harRisk && <p className="mt-2 text-xs text-muted-foreground">{RISK_UNDERLAG_TEXT}</p>}
      {fel && <p className="mt-3 text-sm">{fel}</p>}
      {tillagda > 0 && (
        <p className="mt-3 flex items-center gap-1 text-sm"><Check className="h-4 w-4 text-brand-red" /> {tillagda} kontrollmoment har lagts till nedan. Ändra gärna texten och välj kontrollansvarig.</p>
      )}
      {forslag && forslag.length > 0 && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">Kryssa i de kontroller ni vill använda. Tryck på "Visa hur den görs" för att se stegen.</p>
          {forslag.map((f, i) => {
            const on = valda.has(i);
            const steg = delaISteg(f.metod);
            const oppen = oppna.has(i);
            const vaxla = () => setValda((v) => { const n = new Set(v); if (n.has(i)) n.delete(i); else n.add(i); return n; });
            return (
              <div key={i} className={"rounded-lg border bg-card transition-colors " + (on ? "border-brand-red ring-1 ring-brand-red" : "border-border")}>
                <label className="flex cursor-pointer items-start gap-3 p-4">
                  <Checkbox checked={on} onCheckedChange={vaxla} className="mt-1" aria-label={`Välj ${f.namn}`} />
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-xs font-semibold text-primary-foreground">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sans text-base font-semibold">{f.namn}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        <CalendarClock className="h-3 w-3" /> {FREKVENS_LABEL[f.frekvens]}
                      </span>
                    </div>
                    {f.beskrivning && (
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Vad kontrolleras</p>
                        <p className="text-sm">{f.beskrivning}</p>
                      </div>
                    )}
                    {f.motivering && (
                      <p className="flex gap-1.5 text-xs text-muted-foreground"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span><span className="font-medium">Varför: </span>{f.motivering}</span></p>
                    )}
                  </div>
                </label>
                {steg.length > 0 && (
                  <div className="border-t border-border px-4 py-2 pl-[4.25rem]">
                    <button type="button" onClick={() => setOppna((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; })}
                      className="flex items-center gap-1 text-xs font-medium text-foreground hover:underline" aria-expanded={oppen}>
                      <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (oppen ? "rotate-180" : "")} />
                      {oppen ? "Dölj stegen" : `Visa hur den görs (${steg.length} steg)`}
                    </button>
                    {oppen && (
                      <ol className="mt-2 space-y-1.5 pb-1 text-sm">
                        {steg.map((t, j) => (
                          <li key={j} className="flex gap-2">
                            <span className="w-5 shrink-0 text-right font-sans text-xs font-semibold text-muted-foreground">{j + 1}.</span>
                            <span>{t}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="button" size="sm" onClick={taMed} disabled={valda.size === 0}>
              Ta med valda ({valda.size})
            </Button>
            <span className="text-xs text-muted-foreground">Förslagen är bara hjälp. Ni bestämmer vilka kontroller som behövs.</span>
          </div>
        </div>
      )}
      {forslag && forslag.length === 0 && tillagda === 0 && <p className="mt-3 text-sm text-muted-foreground">Inga förslag kom fram. Prova att beskriva risken lite mer.</p>}
    </div>
  );
}

/** Delar "1. Gör x. 2. Gör y." i separata steg; annars en rad. */
function delaISteg(metod: string | null | undefined): string[] {
  const t = (metod ?? "").trim();
  if (!t) return [];
  const delar = t.split(/(?:^|\s)\d{1,2}[.)]\s+/).map((d) => d.trim()).filter(Boolean);
  return delar.length > 1 ? delar : [t];
}
