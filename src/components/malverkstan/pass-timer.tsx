import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Liten nedräkning för ett pass. Helt klientsidig, inget sparas.
 * Håller sig medvetet diskret, den är ett hjälpmedel och inte en huvudperson.
 */
export function PassTimer({
  minuter,
  etikett = "Starta timer",
  className,
}: {
  minuter: number;
  etikett?: string;
  className?: string;
}) {
  const total = Math.max(1, Math.round(minuter)) * 60;
  const [kvar, setKvar] = useState(total);
  const [igang, setIgang] = useState(false);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!igang) return;
    ref.current = setInterval(() => {
      setKvar((v) => (v <= 0 ? 0 : v - 1));
    }, 1000);
    return () => {
      if (ref.current) clearInterval(ref.current);
    };
  }, [igang]);

  useEffect(() => {
    if (kvar === 0 && igang) setIgang(false);
  }, [kvar, igang]);

  const mm = String(Math.floor(kvar / 60)).padStart(2, "0");
  const ss = String(kvar % 60).padStart(2, "0");
  const slut = kvar === 0;

  if (!igang && kvar === total) {
    return (
      <button
        type="button"
        onClick={() => setIgang(true)}
        className={cn(
          "flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1 font-sans text-xs font-semibold text-muted-foreground transition-colors hover:border-brand-red/40 hover:text-brand-red",
          className,
        )}
      >
        <Timer className="h-3.5 w-3.5" />
        {etikett}
      </button>
    );
  }

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 font-sans text-xs font-semibold",
        slut ? "animate-pulse border-brand-red text-brand-red" : "border-border text-foreground",
        className,
      )}
    >
      <span className="tabular-nums">
        {mm}:{ss}
      </span>
      <button
        type="button"
        onClick={() => setIgang((v) => !v)}
        className="text-muted-foreground hover:text-brand-red"
        aria-label={igang ? "Pausa timern" : "Starta timern"}
      >
        {igang ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        onClick={() => {
          setIgang(false);
          setKvar(total);
        }}
        className="text-muted-foreground hover:text-brand-red"
        aria-label="Nollställ timern"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}
