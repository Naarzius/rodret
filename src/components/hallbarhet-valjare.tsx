import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Label } from "@/components/ui/label";
import { hallbarhetQuery, valjOmrade, type HallbarhetsOmrade, type HallbarhetVal } from "@/lib/hallbarhet";
import { cn } from "@/lib/utils";

/** Högst ett område per spår (klimat och socialt), med egen text per valt område. */
export function HallbarhetValjare({ value, onChange, onIngenKoppling }: { value: HallbarhetVal; onChange: (v: HallbarhetVal) => void; enhetId?: string | null; ingenKoppling?: boolean; onIngenKoppling?: (v: boolean) => void }) {
  const q = useQuery(hallbarhetQuery);
  const omraden = q.data ?? [];
  const sparFor = (id: string) => omraden.find((o) => o.id === id)?.spar;

  // "Ingen koppling" väljs per spår. onIngenKoppling rapporterar om båda spåren är besvarade.
  const [ingen, setIngen] = useState<{ klimat: boolean; social: boolean }>({ klimat: false, social: false });
  const harSpar = (spar: "klimat" | "social") => value.some((v) => sparFor(v.id) === spar);
  const klar = (harSpar("klimat") || ingen.klimat) && (harSpar("social") || ingen.social);
  useEffect(() => { if (omraden.length) onIngenKoppling?.(klar); }, [klar, omraden.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const vaxlaIngen = (spar: "klimat" | "social") => {
    const ny = !ingen[spar];
    if (ny) onChange(value.filter((v) => sparFor(v.id) !== spar));
    setIngen({ ...ingen, [spar]: ny });
  };

  const vaxla = (o: HallbarhetsOmrade) => {
    if (o.spar === "klimat" || o.spar === "social") setIngen((g) => ({ ...g, [o.spar]: false }));
    if (value.some((v) => v.id === o.id)) return onChange(value.filter((v) => v.id !== o.id));
    // Byte inom samma spår ersätter valet och tömmer texten.
    onChange(valjOmrade(value, o, omraden));
  };


  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-2">
        <div>
          <Label>Hållbarhetskoppling</Label>
          <p className="text-xs text-muted-foreground">
            Välj ett klimatområde och ett socialt område, eller Ingen koppling.
          </p>
        </div>
        <ChipRad etikett="Klimat" omraden={omraden.filter((o) => o.spar === "klimat")} value={value} onVal={vaxla}
          ingen={onIngenKoppling ? ingen.klimat : undefined} onIngen={() => vaxlaIngen("klimat")} />
        <ChipRad etikett="Socialt" omraden={omraden.filter((o) => o.spar === "social")} value={value} onVal={vaxla}
          ingen={onIngenKoppling ? ingen.social : undefined} onIngen={() => vaxlaIngen("social")} />
        {onIngenKoppling && !klar && (
          <p className="text-xs text-brand-red">Välj ett område eller Ingen koppling för både klimat och socialt för att gå vidare.</p>
        )}
      </div>
    </TooltipProvider>
  );
}

function ChipRad({
  etikett, omraden, value, onVal, ingen, onIngen,
}: { etikett: string; omraden: HallbarhetsOmrade[]; value: HallbarhetVal; onVal: (o: HallbarhetsOmrade) => void; ingen?: boolean; onIngen?: () => void }) {
  if (!omraden.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-14 shrink-0 font-sans text-xs font-semibold text-muted-foreground">{etikett}</span>
      {omraden.map((o) => {
        const aktiv = value.some((v) => v.id === o.id);
        const klimat = o.spar === "klimat";
        return (
          <Tooltip key={o.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onVal(o)}
                aria-pressed={aktiv}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 font-sans text-xs font-medium transition-colors",
                  klimat
                    ? aktiv ? "border-status-green bg-status-green text-primary-foreground" : "border-status-green/50 text-status-green hover:bg-status-green-bg"
                    : aktiv ? "border-brand-teal bg-brand-teal text-primary-foreground" : "border-brand-teal/50 text-brand-teal hover:bg-brand-teal/10",
                )}
              >
                {o.namn}
              </button>
            </TooltipTrigger>
            {o.malbild && <TooltipContent className="max-w-xs font-serif">{o.malbild}</TooltipContent>}
          </Tooltip>
        );
      })}
      {ingen !== undefined && onIngen && (
        <button
          type="button"
          aria-pressed={ingen}
          onClick={onIngen}
          className={cn(
            "rounded-full border px-2.5 py-0.5 font-sans text-xs font-medium transition-colors",
            ingen ? "border-foreground bg-foreground text-background" : "border-dashed border-border text-muted-foreground hover:bg-muted",
          )}
        >
          Ingen koppling
        </button>
      )}
    </div>
  );
}
