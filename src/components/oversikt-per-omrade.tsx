import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ArrowRight } from "lucide-react";
import { TrafikljusBadge, TrafikljusDot } from "@/components/trafikljus";
import type { Affarsplansmal, Malomrade, Organisationsenhet, Uppfoljning, Verksamhetsmal } from "@/lib/data";
import type { Trafikljus } from "@/lib/types";
import { KlarEtikett, klarStatus } from "@/components/klar-filter";
import { PERIOD_SHORT, type Period } from "@/lib/types";

type Props = {
  mal: Verksamhetsmal[];
  omraden: Malomrade[];
  affars: Affarsplansmal[];
  orgs: Organisationsenhet[];
  uppf: Map<string, Uppfoljning>;
  period?: string;
};

const status = (u: Map<string, Uppfoljning>, id: string): Trafikljus => u.get(id)?.status ?? "ingen";

function Raknare({ mal, uppf }: { mal: Verksamhetsmal[]; uppf: Map<string, Uppfoljning> }) {
  const s: Record<Trafikljus, number> = { gron: 0, gul: 0, rod: 0, ingen: 0 };
  for (const m of mal) s[status(uppf, m.id)]++;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <span className="font-sans font-semibold">{mal.length} mål</span>
      {(["gron", "gul", "rod", "ingen"] as Trafikljus[]).map((k) => (
        <span key={k} className="flex items-center gap-1.5 text-muted-foreground">
          <TrafikljusDot status={k} /> {s[k]}
        </span>
      ))}
    </div>
  );
}

function Enheter({ mal, orgs }: { mal: Verksamhetsmal[]; orgs: Organisationsenhet[] }) {
  const ids = [...new Set(mal.map((m) => m.enhet_id))];
  const namn = ids.map((id) => orgs.find((o) => o.id === id)?.namn ?? "Okänd enhet").sort((a, b) => a.localeCompare(b, "sv"));
  if (namn.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {namn.map((n) => (
        <span key={n} className="rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] text-muted-foreground">{n}</span>
      ))}
    </div>
  );
}

function AffarsmalRad({ a, mal, orgs, uppf, per }: { per: string; a: Affarsplansmal | null; mal: Verksamhetsmal[]; orgs: Organisationsenhet[]; uppf: Map<string, Uppfoljning> }) {
  const [open, setOpen] = useState(false);
  const perEnhet = new Map<string, Verksamhetsmal[]>();
  for (const m of mal) perEnhet.set(m.enhet_id, [...(perEnhet.get(m.enhet_id) ?? []), m]);
  const enheter = [...perEnhet.keys()]
    .map((id) => orgs.find((o) => o.id === id))
    .filter((o): o is Organisationsenhet => !!o)
    .sort((x, y) => x.namn.localeCompare(y.namn, "sv"));
  return (
    <div className="rounded-xl border border-border bg-background">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left hover:bg-muted/40">
        <div className="min-w-0 flex-1">
          <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Affärsmål</div>
          <div className="mt-0.5 font-sans text-sm font-bold leading-snug">{a?.titel ?? "Inte kopplade till något affärsmål"}</div>
          <div className="mt-2"><Raknare mal={mal} uppf={uppf} /></div>
          <Enheter mal={mal} orgs={orgs} />
        </div>
        <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-border p-4">
          {enheter.map((e) => (
            <div key={e.id}>
              <div className="mb-1.5 font-sans text-sm font-bold">{e.namn} <span className="font-normal text-muted-foreground">· {perEnhet.get(e.id)!.length} mål</span></div>
              <ul className="space-y-1.5">
                {perEnhet.get(e.id)!.map((m) => (
                  <li key={m.id}>
                    <Link to="/mal/$malId" params={{ malId: m.id }} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 hover:border-primary/40 hover:bg-muted/40">
                      <span className="min-w-0 flex-1 font-serif text-sm">{m.titel}</span>
                      {m.agare && <span className="text-xs text-muted-foreground">{m.agare}</span>}
                      <KlarEtikett status={klarStatus(m, uppf.get(m.id))} period={per} />
                      <TrafikljusBadge status={status(uppf, m.id)} size="sm" />
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OmradeKort({ o, mal, affars, orgs, uppf, per }: { per: string; o: Malomrade | null; mal: Verksamhetsmal[]; affars: Affarsplansmal[]; orgs: Organisationsenhet[]; uppf: Map<string, Uppfoljning> }) {
  const [open, setOpen] = useState(false);
  const grupper = new Map<string | null, Verksamhetsmal[]>();
  for (const m of mal) {
    const k = m.affarsplansmal_id && affars.some((a) => a.id === m.affarsplansmal_id) ? m.affarsplansmal_id : null;
    grupper.set(k, [...(grupper.get(k) ?? []), m]);
  }
  const lista: (Affarsplansmal | null)[] = [
    ...affars.filter((a) => grupper.has(a.id)).sort((a, b) => a.sortering - b.sortering),
    ...(grupper.has(null) ? [null] : []),
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm" style={{ borderLeft: `6px solid ${o?.farg ?? "#94a3b8"}` }}>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start gap-3 p-5 text-left hover:bg-muted/30">
        <div className="min-w-0 flex-1">
          <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Målområde</div>
          <h3 className="mt-0.5 font-sans text-lg font-extrabold leading-tight">{o?.titel ?? "Utan målområde"}</h3>
          <div className="mt-2"><Raknare mal={mal} uppf={uppf} /></div>
          <Enheter mal={mal} orgs={orgs} />
        </div>
        <span className="mt-1 flex shrink-0 items-center gap-1 font-sans text-xs text-muted-foreground">
          {open ? "Fäll ihop" : `Visa ${lista.length} affärsmål`}
          <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-border bg-muted/20 p-4">
          {lista.map((a) => (
            <AffarsmalRad key={a?.id ?? "utan"} a={a} mal={grupper.get(a?.id ?? null)!} orgs={orgs} uppf={uppf} per={per} />
          ))}
        </div>
      )}
    </section>
  );
}

export function OversiktPerOmrade({ mal, omraden, affars, orgs, uppf, period }: Props) {
  const per = period ? (PERIOD_SHORT[period as Period] ?? period) : "";
  const affarsById = new Map(affars.map((a) => [a.id, a]));
  const perOmrade = new Map<string | null, Verksamhetsmal[]>();
  for (const m of mal) {
    const oid = (m.affarsplansmal_id && affarsById.get(m.affarsplansmal_id)?.malomrade_id) || null;
    perOmrade.set(oid, [...(perOmrade.get(oid) ?? []), m]);
  }
  const lista: (Malomrade | null)[] = [
    ...[...omraden].sort((a, b) => a.sortering - b.sortering).filter((o) => perOmrade.has(o.id)),
    ...(perOmrade.has(null) ? [null] : []),
  ];
  if (lista.length === 0) return null;
  return (
    <div className="space-y-4">
      {lista.map((o) => (
        <OmradeKort key={o?.id ?? "utan"} o={o} mal={perOmrade.get(o?.id ?? null)!} affars={affars} orgs={orgs} uppf={uppf} per={per} />
      ))}
    </div>
  );
}
