import {
  rikstniva,
  SANNOLIKHET_SKALA,
  KONSEKVENS_SKALA,
  RISK_NIVA_FARG,
  RISK_NIVA_LABEL,
  type Risk,
  type RiskNiva,
} from "@/lib/internkontroll";
import { cn } from "@/lib/utils";

const SANN_LABEL: Record<number, string> = Object.fromEntries([1, 2, 3, 4].map((n) => [n, SANNOLIKHET_SKALA[n].namn]));
const KONS_LABEL: Record<number, string> = Object.fromEntries([1, 2, 3, 4].map((n) => [n, KONSEKVENS_SKALA[n].namn]));

/**
 * 4×4 riskmatris. X = Sannolikhet (1–4), Y = Konsekvens (1–4, uppåt).
 */
export function Riskmatris({
  risker,
  onCellClick,
  onRiskClick,
  compact = false,
  showSammanstallning = true,
  vald = null,
}: {
  risker: Risk[];
  onCellClick?: (s: number, k: number) => void;
  onRiskClick?: (r: Risk) => void;
  compact?: boolean;
  showSammanstallning?: boolean;
  vald?: { s: number; k: number } | null;
}) {
  const perCell = new Map<string, Risk[]>();
  for (const r of risker) {
    if (!r.sannolikhet || !r.konsekvens) continue;
    const key = `${r.sannolikhet}-${r.konsekvens}`;
    if (!perCell.has(key)) perCell.set(key, []);
    perCell.get(key)!.push(r);
  }

  const perNiva: Record<RiskNiva, number> = { lag: 0, medium: 0, hog: 0, kritisk: 0 };
  let ejBedomda = 0;
  for (const r of risker) {
    const n = rikstniva(r.sannolikhet, r.konsekvens);
    if (n) perNiva[n]++;
    else ejBedomda++;
  }

  const cellSize = compact ? 56 : 84;
  const axisNums = [1, 2, 3, 4];

  return (
    <div className="flex flex-wrap items-start gap-8">
      {/* Matris — Organisationen cream-kort med röd accent */}
      <div className="inline-block rounded-2xl border-2 border-brand-red/15 bg-brand-cream p-6 shadow-[0_2px_16px_-4px_rgba(207,0,53,0.12)]">
        <div className="mb-4 flex items-center gap-2 border-b-2 border-brand-red/20 pb-3">
          <div className="h-2 w-2 rounded-full bg-brand-red" />
          <h3 className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-brand-burgundy">
            Riskmatris
          </h3>
        </div>
        <div className="flex">
          {/* Y-axel-etikett */}
          <div className="flex flex-col items-center pr-3">
            <div
              className="mb-2 font-serif text-[13px] italic tracking-wide text-brand-burgundy"
              style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
            >
              Konsekvens
            </div>
          </div>

          <div>
            {[...axisNums].reverse().map((k) => (
              <div key={k} className="flex items-center">
                <div
                  className="flex flex-col items-end pr-3 text-right"
                  style={{ width: 96, height: cellSize }}
                >
                  <div className="flex h-full flex-col items-end justify-center">
                    <div className="font-serif text-base font-semibold text-brand-ink leading-none">
                      {k}
                    </div>
                    <div className="mt-0.5 font-sans text-[10px] uppercase tracking-wider text-brand-burgundy/70 leading-tight">
                      {KONS_LABEL[k]}
                    </div>
                  </div>
                </div>
                {axisNums.map((s) => {
                  const key = `${s}-${k}`;
                  const rs = perCell.get(key) ?? [];
                  const niva = rikstniva(s, k)!;
                  const farg = RISK_NIVA_FARG[niva];
                  const isVald = vald?.s === s && vald?.k === k;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onCellClick?.(s, k)}
                      className={cn(
                        "relative m-[3px] flex items-center justify-center rounded-md transition-all",
                        onCellClick && "cursor-pointer hover:scale-[1.05] hover:shadow-md",
                        !onCellClick && "cursor-default",
                        isVald && "scale-[1.05] shadow-lg",
                      )}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        background: isVald
                          ? `linear-gradient(140deg, ${farg}40 0%, ${farg}66 100%)`
                          : `linear-gradient(140deg, ${farg}1a 0%, ${farg}38 100%)`,
                        border: isVald ? `2px solid ${farg}` : `1px solid ${farg}55`,
                      }}
                      title={`Sannolikhet ${s} × Konsekvens ${k} = ${s * k} (${RISK_NIVA_LABEL[niva]})`}
                    >
                      <span
                        className="absolute right-1.5 top-1 font-serif text-[11px] italic opacity-70"
                        style={{ color: farg }}
                      >
                        {s * k}
                      </span>
                      {rs.length > 0 && (
                        <div
                          className="flex items-center justify-center rounded-full font-sans font-bold text-white shadow-md ring-[3px] ring-brand-cream"
                          style={{
                            background: farg,
                            width: compact ? 30 : 42,
                            height: compact ? 30 : 42,
                            fontSize: compact ? 13 : 17,
                          }}
                        >
                          {rs.length}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* X-axel — siffror + labels direkt under boxarna */}
            <div className="mt-1 flex">
              <div style={{ width: 96 }} />
              {axisNums.map((s) => (
                <div
                  key={s}
                  className="mx-[3px] flex flex-col items-center"
                  style={{ width: cellSize }}
                >
                  <div className="font-serif text-base font-semibold text-brand-ink leading-none">
                    {s}
                  </div>
                  <div className="mt-0.5 font-sans text-[10px] uppercase tracking-wider text-brand-burgundy/70 text-center leading-tight">
                    {SANN_LABEL[s]}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-center font-serif text-[13px] italic tracking-wide text-brand-burgundy">
              Sannolikhet
            </div>
          </div>
        </div>
      </div>

      {/* Sammanställning — Organisationen-stil */}
      {showSammanstallning && (
      <div className="min-w-[260px] space-y-2">
        <div className="rounded-xl border-2 border-brand-red/15 bg-brand-cream px-4 py-3">
          <div className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-brand-burgundy/70">
            Totalt registrerat
          </div>
          <div className="font-serif text-2xl font-semibold text-brand-ink leading-tight">
            {risker.length} <span className="text-base italic text-brand-burgundy">risker</span>
          </div>
        </div>
        {(["kritisk", "hog", "medium", "lag"] as RiskNiva[]).map((n) => (
          <div
            key={n}
            className="flex items-center justify-between rounded-lg border border-brand-red/10 bg-card px-3 py-2"
          >
            <div className="flex items-center gap-2.5">
              <div
                className="h-4 w-8 rounded-sm"
                style={{ background: RISK_NIVA_FARG[n], boxShadow: `0 1px 4px ${RISK_NIVA_FARG[n]}66` }}
              />
              <span className="font-sans text-sm font-medium text-brand-ink">
                {RISK_NIVA_LABEL[n]}
              </span>
            </div>
            <span className="font-serif text-base font-semibold tabular-nums text-brand-ink">
              {perNiva[n]}
            </span>
          </div>
        ))}
        {ejBedomda > 0 && (
          <div className="flex items-center justify-between rounded-lg border border-dashed border-brand-burgundy/25 px-3 py-2">
            <div className="flex items-center gap-2.5">
              <div className="h-4 w-8 rounded-sm bg-muted" />
              <span className="font-sans text-sm text-muted-foreground">Ej bedömda</span>
            </div>
            <span className="font-serif text-base tabular-nums text-muted-foreground">
              {ejBedomda}
            </span>
          </div>
        )}

        {/* Skalförklaring */}
        <div className="mt-3 overflow-hidden rounded-xl border-2 border-brand-red/15 bg-brand-cream">
          <div className="border-b border-brand-red/15 bg-brand-red/5 px-3 py-2">
            <div className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-brand-burgundy">
              Bedömningsskala
            </div>
          </div>
          <div className="p-3">
            <div className="mb-2 grid grid-cols-[20px_1fr_1fr] items-center gap-x-3 font-sans text-[10px] font-bold uppercase tracking-wider text-brand-burgundy/70">
              <span />
              <span>Konsekvens</span>
              <span>Sannolikhet</span>
            </div>
            {[4, 3, 2, 1].map((n) => {
              const kons = KONSEKVENS_SKALA[n].namn;
              const sann = SANNOLIKHET_SKALA[n].namn;
              return (
                <div
                  key={n}
                  className="grid grid-cols-[20px_1fr_1fr] items-baseline gap-x-3 border-t border-brand-red/10 py-1.5 first:border-t-0"
                >
                  <span className="text-center font-serif text-base font-semibold text-brand-ink">
                    {n}
                  </span>
                  <span className="font-sans text-xs text-brand-ink">{kons}</span>
                  <span className="font-sans text-xs text-brand-burgundy/80">{sann}</span>
                </div>
              );
            })}
          </div>
        </div>


        {onRiskClick && risker.length > 0 && (
          <div className="mt-3 max-h-[240px] space-y-1 overflow-y-auto pr-1">
            {risker.slice(0, 6).map((r) => {
              const niva = rikstniva(r.sannolikhet, r.konsekvens);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onRiskClick(r)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-card p-2 text-left text-xs hover:border-brand-red/40 hover:shadow-sm"
                >
                  <span className="line-clamp-1">{r.titel}</span>
                  {niva && (
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                      style={{ background: RISK_NIVA_FARG[niva] }}
                    >
                      {(r.sannolikhet ?? 0) * (r.konsekvens ?? 0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
