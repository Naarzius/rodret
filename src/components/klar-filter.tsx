import { CheckCircle2 } from "lucide-react";
import type { Verksamhetsmal } from "@/lib/data";

export type KlarFilterVal = "alla" | "klara" | "ej_klara" | "avslutade";

type U = { klarmarkerad_at: string | null } | undefined;

export function klarStatus(m: Pick<Verksamhetsmal, "avslutad_at">, u: U): "avslutad" | "klar" | "ej" {
  if (m.avslutad_at) return "avslutad";
  if (u?.klarmarkerad_at) return "klar";
  return "ej";
}

export function matcharKlarFilter(val: KlarFilterVal, m: Pick<Verksamhetsmal, "avslutad_at">, u: U) {
  const s = klarStatus(m, u);
  if (val === "alla") return true;
  if (val === "klara") return s === "klar";
  if (val === "avslutade") return s === "avslutad";
  return s === "ej";
}

const VAL: { id: KlarFilterVal; label: string }[] = [
  { id: "alla", label: "Alla" },
  { id: "klara", label: "Klara" },
  { id: "ej_klara", label: "Inte klara" },
  { id: "avslutade", label: "Avslutade" },
];

export function KlarFilter({
  value,
  onChange,
  antal,
}: {
  value: KlarFilterVal;
  onChange: (v: KlarFilterVal) => void;
  antal?: Partial<Record<KlarFilterVal, number>>;
}) {
  return (
    <div role="group" aria-label="Visa mål" className="inline-flex flex-wrap gap-1 rounded-full border border-border bg-card p-1">
      {VAL.map((v) => {
        const aktiv = value === v.id;
        return (
          <button
            key={v.id}
            type="button"
            aria-pressed={aktiv}
            onClick={() => onChange(v.id)}
            className={`rounded-full px-3 py-1 font-sans text-xs font-semibold transition ${
              aktiv ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {v.label}
            {antal?.[v.id] !== undefined && <span className="ml-1 opacity-75">({antal[v.id]})</span>}
          </button>
        );
      })}
    </div>
  );
}

export function KlarEtikett({ status, period }: { status: "avslutad" | "klar" | "ej"; period: string }) {
  if (status === "ej") return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-green/15 px-2 py-0.5 font-sans text-[11px] font-bold text-brand-green">
      <CheckCircle2 className="h-3.5 w-3.5" />
      {status === "avslutad" ? "Avslutat" : `Klar ${period}`}
    </span>
  );
}

export function raknaKlar<T extends Pick<Verksamhetsmal, "id" | "avslutad_at">>(mal: T[], uppf: Map<string, NonNullable<U>>) {
  const r: Record<KlarFilterVal, number> = { alla: mal.length, klara: 0, ej_klara: 0, avslutade: 0 };
  for (const m of mal) {
    const s = klarStatus(m, uppf.get(m.id));
    if (s === "klar") r.klara++;
    else if (s === "avslutad") r.avslutade++;
    else r.ej_klara++;
  }
  return r;
}
