import { formateraVarde, type KpiMeta, type KpiVarde } from "@/lib/hallbarhet-varden";

type Rad = { namn: string; varde: number | null };

/** Jämför förvaltningsområdena på huvudmåttet, med bolagssnittet som linje. */
export function Nedbrytning({ rader, bolag, matt }: { rader: Rad[]; bolag: KpiVarde | null; matt: KpiMeta }) {
  const med = rader.filter((r) => r.varde != null) as { namn: string; varde: number }[];
  if (med.length === 0) return <p className="font-serif text-sm text-muted-foreground">Inga värden per förvaltningsområde ännu.</p>;
  const max = Math.max(...med.map((r) => r.varde), bolag?.varde ?? 0) * 1.1 || 1;
  const pos = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="space-y-2">
      {rader.map((r) => (
        <div key={r.namn} className="grid grid-cols-[10rem_1fr_4rem] items-center gap-3">
          <span className="truncate font-sans text-sm">{r.namn}</span>
          <div className="relative h-5 rounded bg-muted/50">
            {r.varde != null && <div className="h-full rounded bg-brand-red/80" style={{ width: pos(r.varde) }} />}
            {bolag && <div className="absolute inset-y-[-3px] w-0.5 bg-foreground" style={{ left: pos(bolag.varde) }} />}
          </div>
          <span className="text-right font-sans text-sm font-semibold tabular-nums">
            {r.varde == null ? <span className="font-normal text-muted-foreground">saknas</span> : formateraVarde(r.varde, matt.enhet_for_varde)}
          </span>
        </div>
      ))}
      {bolag && (
        <p className="flex items-center gap-2 pt-1 font-sans text-xs text-muted-foreground">
          <span className="inline-block h-3 w-0.5 bg-foreground" /> Hela bolaget: {formateraVarde(bolag.varde, matt.enhet_for_varde)}
        </p>
      )}
    </div>
  );
}
