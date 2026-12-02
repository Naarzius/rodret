import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type React from "react";
import { useQuery } from "@tanstack/react-query";
import type { Period } from "@/lib/types";
import { PERIOD_LABEL, PERIODER } from "@/lib/types";
import { fetchDeadlines } from "@/lib/deadlines";
import { aktuellPeriod, periodFranKalender } from "@/lib/aktuell-period";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArSelectItems } from "@/components/ar-select-items";
import { useArStangt } from "@/lib/verksamhetsar";
import { Lock } from "lucide-react";

type Ctx = {
  period: Period;
  ar: number;
  setPeriod: (p: Period) => void;
  setAr: (n: number) => void;
  /** Perioden verktyget räknat fram från deadlines (eller kalender). */
  aktuell: { period: Period; ar: number };
  /** Sant när användaren tittar på en annan period än den aktuella. */
  arHistorisk: boolean;
  aterstall: () => void;
};

// Samma context-instans även efter omladdning av koden (undviker "must be used inside PeriodProvider").
const g = globalThis as unknown as { __periodCtx?: React.Context<Ctx | null> };
const PeriodContext = g.__periodCtx ?? (g.__periodCtx = createContext<Ctx | null>(null));

export function PeriodProvider({ children, initialPeriod }: { children: ReactNode; initialPeriod?: Period }) {
  const kalender = useMemo(() => periodFranKalender(), []);
  const [period, setPeriodState] = useState<Period>(initialPeriod ?? kalender.period);
  const [ar, setArState] = useState<number>(kalender.ar);
  const manuellt = useRef(false);

  const deadlinesQ = useQuery({
    queryKey: ["period-deadlines-alla"],
    queryFn: () => fetchDeadlines(),
    staleTime: 5 * 60_000,
  });

  const aktuell = useMemo(
    () => aktuellPeriod(deadlinesQ.data ?? []),
    [deadlinesQ.data],
  );

  // Sätt aktuell period när deadlines laddats — men aldrig över ett manuellt val.
  useEffect(() => {
    if (manuellt.current || !deadlinesQ.data) return;
    setPeriodState(aktuell.period);
    setArState(aktuell.ar);
  }, [aktuell.period, aktuell.ar, deadlinesQ.data]);

  const setPeriod = (p: Period) => {
    manuellt.current = true;
    setPeriodState(p);
  };
  const setAr = (n: number) => {
    manuellt.current = true;
    setArState(n);
  };
  const aterstall = () => {
    manuellt.current = false;
    setPeriodState(aktuell.period);
    setArState(aktuell.ar);
  };

  return (
    <PeriodContext.Provider
      value={{
        period,
        ar,
        setPeriod,
        setAr,
        aktuell: { period: aktuell.period, ar: aktuell.ar },
        arHistorisk: period !== aktuell.period || ar !== aktuell.ar,
        aterstall,
      }}
    >
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error("usePeriod must be used inside PeriodProvider");
  return ctx;
}

export function PeriodSelector() {
  const { period, ar, setPeriod, setAr, aktuell, arHistorisk, aterstall } = usePeriod();
  const arStangt = useArStangt(ar);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex h-10 items-center rounded-md border border-input bg-card shadow-sm">
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger aria-label="Period" className="h-full w-[190px] rounded-r-none border-0 bg-transparent shadow-none focus:ring-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODER.map((p) => (
              <SelectItem key={p} value={p}>
                {PERIOD_LABEL[p]}
                {p === aktuell.period ? " · aktuell" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="h-5 w-px bg-border" aria-hidden />
        <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
          <SelectTrigger aria-label="År" className="h-full w-[92px] rounded-l-none border-0 bg-transparent font-semibold shadow-none focus:ring-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <ArSelectItems />
          </SelectContent>
        </Select>
      </div>
      {arStangt && (
        <Badge variant="outline" className="shrink-0 gap-1 border-border bg-muted text-muted-foreground">
          <Lock className="h-3 w-3" />
          {ar} är stängt, skrivskyddat
        </Badge>
      )}
      {arHistorisk && (
        <button type="button" onClick={aterstall} className="shrink-0">
          <Badge variant="outline" className="cursor-pointer gap-1">
            Visar {PERIOD_LABEL[period]} {ar}, tillbaka till {PERIOD_LABEL[aktuell.period]} {aktuell.ar}
          </Badge>
        </button>
      )}
    </div>
  );
}
