import { useQuery } from "@tanstack/react-query";
import { fetchOmradesprofil, foreslagnaNycklar, hallbarhetQuery, valjOmrade, type HallbarhetVal } from "@/lib/hallbarhet";
import { cn } from "@/lib/utils";

export function OmradesprofilKort({ enhetId, value, onChange }: { enhetId: string | null | undefined; value?: HallbarhetVal; onChange?: (v: HallbarhetVal) => void }) {
  const q = useQuery({
    queryKey: ["omradesprofil", enhetId],
    queryFn: () => fetchOmradesprofil(enhetId!),
    enabled: !!enhetId,
  });
  const omr = useQuery(hallbarhetQuery);
  const p = q.data;
  if (!p) return null;

  const forslag = foreslagnaNycklar(p)
    .map((n) => (omr.data ?? []).find((o) => o.nyckel === n))
    .filter((o): o is NonNullable<typeof o> => !!o);
  const sarskilt = p.utsatthet?.includes("särskilt");
  const etikett = "rounded-full border border-border bg-card px-2 py-0.5 font-sans text-xs";

  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-sans text-sm font-semibold">Så ser det ut hos er</span>
        <span className="text-xs text-muted-foreground">Fastighetsutvecklingsplanen, 2026 · {p.omradesnamn}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.utsatthet && (
          <span className={cn(etikett, sarskilt && "border-brand-red/40 text-brand-red")}>{p.utsatthet}</span>
        )}
        {p.energi_kwh_m2 != null && <span className={etikett}>Energi {p.energi_kwh_m2} kWh/m²</span>}
        {p.klimatrisk != null && <span className={etikett}>Klimatrisk {p.klimatrisk}</span>}
        {p.omflyttning_pct != null && <span className={etikett}>Omflyttning {String(p.omflyttning_pct).replace(".", ",")} %</span>}
      </div>
      {forslag.length > 0 && (
        <p className="text-sm">
          Det här ligger nära er:{" "}
          {forslag.map((o, i) => (
            <span key={o.id}>
              {i > 0 && (i === forslag.length - 1 ? " och " : ", ")}
              {onChange && value ? (
                <button type="button" onClick={() => onChange(valjOmrade(value, o, omr.data ?? []))} className="font-semibold underline decoration-dotted underline-offset-2 hover:text-primary">
                  {o.namn}
                </button>
              ) : (
                <span className="font-semibold">{o.namn}</span>
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
