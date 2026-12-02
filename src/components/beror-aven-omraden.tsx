import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Omrade = { id: string; titel: string; farg: string | null };

/** Frivilligt val: andra målområden som målet också berör. Huvudområdet räknas, dessa visas bara. */
export function BerorAvenOmraden({
  omraden, huvudId, valda, onChange,
}: {
  omraden: Omrade[];
  huvudId: string;
  valda: string[];
  onChange: (ids: string[]) => void;
}) {
  if (!huvudId) return null;
  const ovriga = omraden.filter((o) => o.id !== huvudId);
  if (!ovriga.length) return null;
  const toggle = (id: string) =>
    onChange(valda.includes(id) ? valda.filter((x) => x !== id) : [...valda, id]);
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4">
      <div className="font-sans text-sm font-semibold">Berör målet även andra målområden? <span className="font-normal text-muted-foreground">(frivilligt)</span></div>
      <p className="mt-1 text-xs text-muted-foreground">
        Området du valde ovan är målets huvudområde – det är där målet räknas. Kryssa i fler om målet också påverkar dem.
        Är du osäker kan du hoppa över det här.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ovriga.map((o) => {
          const on = valda.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => toggle(o.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                on ? "border-brand-red bg-brand-red/10 font-semibold" : "border-border bg-white hover:border-brand-red/40",
              )}
            >
              <span className={cn("flex h-4 w-4 items-center justify-center rounded border", on ? "border-brand-red bg-brand-red text-white" : "border-border")}>
                {on && <Check className="h-3 w-3" />}
              </span>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: o.farg ?? "#c8102e" }} />
              {o.titel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Liten etikett som visar övriga berörda målområden. */
export function BerorAvenEtikett({ omraden, ids }: { omraden: Omrade[]; ids: string[] | null | undefined }) {
  const namn = (ids ?? []).map((id) => omraden.find((o) => o.id === id)?.titel).filter(Boolean);
  if (!namn.length) return null;
  return <span className="text-xs text-muted-foreground">Berör även: {namn.join(", ")}</span>;
}
