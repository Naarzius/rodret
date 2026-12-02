import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export type OmrAktivitet = { id: string; titel: string; status: string; mal_id: string; enhetId: string; enhetNamn: string };

const STATUS: Record<string, { text: string; ord: number }> = {
  pagaende: { text: "Pågående", ord: 0 },
  "ej_pabörjad": { text: "Ej påbörjad", ord: 1 },
  pausad: { text: "Pausad", ord: 2 },
  klar: { text: "Klar", ord: 3 },
};

export function AktiviteterOmrade({ aktiviteter, egnaEnheter }: { aktiviteter: OmrAktivitet[]; egnaEnheter: Set<string> }) {
  const grupper = new Map<string, { namn: string; rader: OmrAktivitet[] }>();
  for (const a of aktiviteter) {
    const g = grupper.get(a.enhetId) ?? { namn: a.enhetNamn, rader: [] };
    g.rader.push(a);
    grupper.set(a.enhetId, g);
  }
  const lista = [...grupper.entries()].sort(([ia, a], [ib, b]) =>
    Number(egnaEnheter.has(ib)) - Number(egnaEnheter.has(ia)) || a.namn.localeCompare(b.namn, "sv"));

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <h3 className="flex items-baseline gap-2 font-sans text-base font-semibold text-foreground">
        Så här arbetar vi med det nu
        {aktiviteter.length > 0 && <span className="text-xs font-normal text-muted-foreground">{aktiviteter.length}</span>}
      </h3>
      {aktiviteter.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga aktiviteter är kopplade hit i år.</p>
      ) : (
        <div className="space-y-4">
          {lista.map(([id, g]) => (
            <div key={id}>
              <div className="mb-1 font-sans text-sm font-semibold text-foreground/80">{g.namn}</div>
              <ul className="divide-y divide-border/60 rounded-lg border border-border bg-card">
                {[...g.rader].sort((a, b) => (STATUS[a.status]?.ord ?? 1) - (STATUS[b.status]?.ord ?? 1) || a.titel.localeCompare(b.titel, "sv")).map((a) => {
                  const klar = a.status === "klar";
                  return (
                    <li key={a.id} className={cn("flex items-center justify-between gap-3 px-3 py-2 text-sm", klar && "opacity-50")}>
                      <Link to="/mal/$malId" params={{ malId: a.mal_id }} className="hover:text-primary hover:underline">{a.titel}</Link>
                      <span className={cn("shrink-0 text-xs", a.status === "pagaende" ? "font-semibold text-foreground" : "text-muted-foreground")}>
                        {STATUS[a.status]?.text ?? a.status}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
