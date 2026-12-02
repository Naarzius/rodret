import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Pencil, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDelomraden, grupperaDelomradesMal } from "@/lib/delomraden";
import { usePermissions } from "@/hooks/use-permissions";
import { MAL_STATUS_LABEL, type Verksamhetsmal, type Aktivitet } from "@/lib/data";

export function DelomradesMal({ enhetId, mal, aktiviteter }: { enhetId: string; mal: Verksamhetsmal[]; aktiviteter: Aktivitet[] }) {
  const omraden = useDelomraden();
  const perm = usePermissions();
  const [val, setVal] = useState("alla");
  const [oppna, setOppna] = useState<Set<string>>(new Set());
  const delomraden = (omraden.data ?? []).filter((d) => d.enhet_id === enhetId);
  if (!delomraden.length) return null;
  const grupper = grupperaDelomradesMal(mal, delomraden);
  return <section className="mb-8 rounded-2xl border border-border border-l-4 border-l-brand-red bg-card p-5 shadow-sm sm:p-6">
    <div className="mb-4">
      <h2 className="font-sans text-lg font-semibold">Mål per delområde</h2>
      <p className="text-sm text-muted-foreground">Enhetens mål grupperade efter delområde. Allt räknas samlat för enheten.</p>
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Visa mål per delområde">
      <Button size="sm" variant={val === "alla" ? "default" : "outline"} onClick={() => setVal("alla")}>Alla delområden</Button>
      {delomraden.map((d) => <Button key={d.id} size="sm" variant={val === d.id ? "default" : "outline"} onClick={() => { setVal(d.id); setOppna((s) => new Set([...s, d.id])); }}>{d.namn}</Button>)}
      <Button size="sm" variant={val === "ovriga" ? "default" : "outline"} onClick={() => { setVal("ovriga"); setOppna((s) => new Set([...s, "ovriga"])); }}>Övriga mål</Button>
    </div>
    {grupper.filter((g) => val === "alla" || val === g.id).map((g) => <div key={g.id} className="border-t border-border py-3 first-of-type:border-t">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" className="min-w-0 flex-1 justify-start whitespace-normal text-left" aria-expanded={oppna.has(g.id)} onClick={() => setOppna((s) => { const n = new Set(s); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; })}>
          <ChevronDown className={`mr-2 h-4 w-4 shrink-0 ${oppna.has(g.id) ? "" : "-rotate-90"}`} /><span className="font-bold">{g.namn}</span><Badge variant="secondary" className="ml-2">{g.mal.length} mål</Badge>
        </Button>
        {perm.kanRedigeraMalI(enhetId, g.id === "ovriga" ? null : g.id) && <Button variant="outline" size="sm" asChild><Link to="/mal/ny" search={{ delomrade: g.id === "ovriga" ? undefined : g.id }}><Plus className="mr-1 h-4 w-4" />Nytt mål</Link></Button>}
      </div>
      {oppna.has(g.id) && <ul className="mt-2 divide-y divide-border pl-3 sm:pl-8">
        {g.mal.map((m) => {
          const akt = aktiviteter.filter((a) => a.mal_id === m.id);
          return <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
            <Link className="min-w-0 flex-1" to="/mal/$malId" params={{ malId: m.id }}><p className="font-semibold hover:underline">{m.titel}</p><p className="text-sm text-muted-foreground">{m.agare}{akt.length ? ` · ${akt.filter((a) => a.status === "klar").length}/${akt.length} aktiviteter klara` : ""}</p></Link>
            <Badge variant="secondary">{MAL_STATUS_LABEL[m.status]}</Badge>
            {perm.kanRedigeraMalI(m.enhet_id, m.delomrade_id) && <Button variant="outline" size="sm" asChild><Link to="/mal/redigera/$malId" params={{ malId: m.id }}><Pencil className="mr-1 h-3.5 w-3.5" />Redigera</Link></Button>}
          </li>;
        })}
        {!g.mal.length && <li className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Target className="h-4 w-4" />Inga mål ännu</li>}
      </ul>}
    </div>)}
  </section>;
}