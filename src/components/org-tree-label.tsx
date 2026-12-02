import { useCallback, useState } from "react";
import { Building2, ChevronRight, Network } from "lucide-react";

const STEG = 22; // px per nivå

/** Gemensam in-/utfällning för alla organisationsträd i verktyget. */
export function useOrgCollapse(initialtStangda?: Iterable<string>) {
  const [stangda, setStangda] = useState<Set<string>>(
    () => new Set(initialtStangda ?? []),
  );

  const toggle = useCallback((id: string) => {
    setStangda((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const arOppen = useCallback((id: string) => !stangda.has(id), [stangda]);
  const oppnaAlla = useCallback(() => setStangda(new Set()), []);
  const stangAlla = useCallback(
    (ids: string[]) => setStangda(new Set(ids)),
    [],
  );

  return { arOppen, toggle, oppnaAlla, stangAlla, stangda };
}

/**
 * Enhetlig visning av en organisationsenhet i alla träd/listor/selects.
 * Nivå 0 = koncern, nivå 1 = bolag/huvudenhet, nivå 2+ = underenhet.
 * Hierarkin visas med guidelinjer, ikoner och typografi — aldrig streck i namnet.
 */
export function OrgTreeLabel({
  namn,
  djup,
  harBarn = false,
  antalBarn,
  oppen,
  onToggle,
  compact = false,
}: {
  namn: string;
  djup: number;
  harBarn?: boolean;
  antalBarn?: number;
  oppen?: boolean;
  onToggle?: () => void;
  compact?: boolean;
}) {
  const d = Math.max(0, djup);

  return (
    <span className="flex min-w-0 items-stretch">
      {/* Guidelinjer per nivå */}
      {Array.from({ length: d }).map((_, i) => {
        const sista = i === d - 1;
        return (
          <span key={i} aria-hidden className="relative shrink-0" style={{ width: STEG }}>
            <span
              className={`absolute inset-y-0 left-[8px] w-px ${sista ? "bg-[var(--brand-teal)]/45" : "bg-border/70"}`}
            />
            {sista && (
              <span className="absolute left-[8px] top-1/2 h-px w-[12px] bg-[var(--brand-teal)]/45" />
            )}
          </span>
        );
      })}


      {/* Fäll in/ut */}
      {onToggle ? (
        harBarn ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            aria-expanded={oppen}
            aria-label={oppen ? `Fäll ihop ${namn}` : `Fäll ut ${namn}`}
            className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <ChevronRight
              className={`h-4 w-4 transition-transform duration-200 ${oppen ? "rotate-90" : ""}`}
            />
          </button>
        ) : (
          <span className="mr-1 h-6 w-6 shrink-0" aria-hidden />
        )
      ) : null}

      <span className="flex min-w-0 items-center gap-2">
        {d === 0 ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--brand-teal)] text-white">
            <Building2 className="h-3.5 w-3.5" />
          </span>
        ) : d === 1 ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--brand-teal)]/12 text-[var(--brand-teal)]">
            <Network className="h-3.5 w-3.5" />
          </span>
        ) : (
          <span
            aria-hidden
            className={`shrink-0 rounded-full ${
              harBarn ? "h-2 w-2 bg-[var(--brand-teal)]/50" : "h-1.5 w-1.5 bg-border"
            }`}
          />
        )}

        <span
          className={
            d === 0
              ? `truncate font-bold uppercase tracking-wide text-foreground ${compact ? "text-xs" : "text-sm"}`
              : d === 1
                ? "truncate text-sm font-semibold text-foreground"
                : d === 2
                  ? "truncate text-sm font-medium text-foreground/90"
                  : "truncate text-sm text-muted-foreground"
          }
        >
          {namn}
        </span>

        {harBarn && antalBarn ? (
          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
            {antalBarn}
          </span>
        ) : null}


      </span>
    </span>
  );
}
