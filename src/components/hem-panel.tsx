import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/*
 * Hem-rutnät: kompakta statusrutor överst som både ger lägesbild och
 * fäller ut motsvarande panel längre ner på sidan.
 */

export type PanelId =
  | "att-gora"
  | "aterkoppling"
  | "siffror"
  | "enheter"
  | "do-board"
  | "kom-igang"
  | "sa-hanger";

const LAGRINGSNYCKEL = "rodret:hem-paneler";

export function useHemPaneler(standard: Partial<Record<PanelId, boolean>>) {
  const [open, setOpen] = useState<Partial<Record<PanelId, boolean>>>(standard);

  useEffect(() => {
    try {
      const rått = localStorage.getItem(LAGRINGSNYCKEL);
      if (rått) setOpen((f) => ({ ...f, ...(JSON.parse(rått) as Record<string, boolean>) }));
    } catch {
      /* ignorera */
    }
  }, []);

  const toggle = useCallback((id: PanelId, tvinga?: boolean) => {
    setOpen((f) => {
      const next = { ...f, [id]: tvinga ?? !f[id] };
      try {
        localStorage.setItem(LAGRINGSNYCKEL, JSON.stringify(next));
      } catch {
        /* ignorera */
      }
      return next;
    });
  }, []);

  return { open, toggle };
}

export function scrollaTill(id: PanelId) {
  requestAnimationFrame(() => {
    document.getElementById(`panel-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

export type RutaDef = {
  id: PanelId;
  icon: LucideIcon;
  rubrik: string;
  varde: string;
  ton?: "teal" | "red" | "green" | "neutral";
  /** Om satt: rutan navigerar till sidan istället för att fälla ut en panel. */
  till?: string;
};


const TON: Record<NonNullable<RutaDef["ton"]>, { ikon: string; ring: string; varde: string }> = {
  teal: { ikon: "bg-brand-teal/12 text-brand-teal", ring: "hover:border-brand-teal/50", varde: "text-brand-teal" },
  red: { ikon: "bg-brand-red/12 text-brand-red", ring: "hover:border-brand-red/50", varde: "text-brand-red" },
  green: {
    ikon: "bg-brand-green/12 text-brand-green",
    ring: "hover:border-brand-green/50",
    varde: "text-brand-green",
  },
  neutral: { ikon: "bg-muted text-muted-foreground", ring: "hover:border-foreground/25", varde: "text-foreground" },
};

export function HemRutnat({
  rutor,
  open,
  onValj,
}: {
  rutor: RutaDef[];
  open: Partial<Record<PanelId, boolean>>;
  onValj: (id: PanelId) => void;
}) {
  if (rutor.length === 0) return null;
  return (
    <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {rutor.map((r) => {
        const ton = TON[r.ton ?? "neutral"];
        const aktiv = !!open[r.id];
        const klass = `group flex cursor-pointer flex-col rounded-[1.5rem] border bg-card p-7 text-left shadow-sm transition-all hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50 ${
          aktiv ? "border-foreground/20" : "border-border"
        }`;
        const innehall = (
          <>
            <span className="mb-6 flex items-start justify-between">
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${ton.ikon}`}>
                <r.icon className="h-6 w-6" />
              </span>
              <span className="text-muted-foreground/40 transition-colors group-hover:text-brand-teal">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </span>
            <span className="block truncate font-sans text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {r.rubrik}
            </span>
            <span className={`mt-1 block truncate font-sans text-2xl font-extrabold leading-tight ${ton.varde}`}>
              {r.varde}
            </span>
          </>
        );

        if (r.till) {
          return (
            <Link key={r.id} to={r.till} className={klass}>
              {innehall}
            </Link>
          );
        }
        return (
          <button key={r.id} type="button" onClick={() => onValj(r.id)} aria-expanded={aktiv} className={klass}>
            {innehall}
          </button>
        );
      })}
    </div>
  );
}




export function HemPanel({
  id,
  icon: Icon,
  rubrik,
  undertext,
  open,
  onToggle,
  children,
  ton = "neutral",
}: {
  id: PanelId;
  icon: LucideIcon;
  rubrik: string;
  undertext?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  ton?: NonNullable<RutaDef["ton"]>;
}) {
  const t = TON[ton];
  return (
    <section
      id={`panel-${id}`}
      className="mb-4 scroll-mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left transition hover:bg-muted/50 md:px-5"
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${t.ikon}`}>
          <Icon className="h-4.5 w-4.5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-sans text-base font-extrabold tracking-tight">{rubrik}</span>
          {undertext && (
            <span className="block truncate font-serif text-xs text-muted-foreground">{undertext}</span>
          )}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <div className="border-t border-border p-4 md:p-5">{children}</div>}
    </section>
  );
}
