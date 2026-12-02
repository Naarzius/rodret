import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, CheckCircle2, ListChecks, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Verksamhetsmal } from "@/lib/data";
import { raknaMalinnehall, type MalinnehallFilter, type MalinnehallRad } from "@/lib/malinnehall";
import { useStegHistorik } from "@/hooks/use-steg-historik";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusNamn = { utkast: "Utkast", inskickad: "Inskickat", avvisad: "För komplettering", godkand: "Godkänt" };
const snitt = (n: number) => n.toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function MalinnehallOversikt({ mal, ar, enhetNamn, vy }: {
  mal: Verksamhetsmal[];
  ar: number;
  enhetNamn: Map<string, string>;
  vy: string;
}) {
  const [valt, setValt] = useState<MalinnehallFilter | null>(null);
  const stang = useStegHistorik(valt !== null, () => setValt(null));
  const ids = mal.map((m) => m.id).sort();
  const innehall = useQuery({
    queryKey: ["malinnehall", ar, ids],
    refetchOnMount: "always",
    queryFn: async (): Promise<MalinnehallRad[]> => {
      const rader: MalinnehallRad[] = [];
      // Exact embedded counts avoid downloading or truncating the child rows.
      for (let start = 0; start < ids.length; start += 100) {
        const batch = ids.slice(start, start + 100);
        const { data, error } = await supabase.from("verksamhetsmal")
          .select("id,matt(count),aktivitet(count)").in("id", batch);
        if (error) throw error;
        if (data.length !== batch.length) throw new Error("Alla mål kunde inte läsas. Försök igen.");
        rader.push(...data.map((m) => ({ id: m.id, nyckeltal: m.matt[0]?.count ?? 0, aktiviteter: m.aktivitet[0]?.count ?? 0 })));
      }
      return rader;
    },
  });
  const r = innehall.data ? raknaMalinnehall(innehall.data) : null;
  const kort = r ? [
    { filter: "nyckeltal" as const, titel: "Saknar nyckeltal", antal: r.utanNyckeltal.length, procent: r.andelUtanNyckeltal, ikon: BarChart3, ton: "text-primary" },
    { filter: "aktiviteter" as const, titel: "Saknar aktiviteter", antal: r.utanAktiviteter.length, procent: r.andelUtanAktiviteter, ikon: ListChecks, ton: "text-foreground" },
    { filter: "bada" as const, titel: "Har båda", antal: r.medBada.length, procent: r.andelMedBada, ikon: CheckCircle2, ton: "text-brand-teal" },
  ] : [];
  const valdaIds = new Set((valt === "nyckeltal" ? r?.utanNyckeltal : valt === "aktiviteter" ? r?.utanAktiviteter : r?.medBada)?.map((m) => m.id) ?? []);
  const valdaMal = mal.filter((m) => valdaIds.has(m.id));
  const rubrik = kort.find((k) => k.filter === valt)?.titel;
  const antalPerMal = new Map(innehall.data?.map((m) => [m.id, m]) ?? []);

  return (
    <section aria-label="Nyckeltal och aktiviteter" className="mt-6 space-y-4 border-t border-border pt-6">
        <div>
          <h3 className="text-base font-bold">Nyckeltal och aktiviteter</h3>
          <p className="mt-1 text-sm text-muted-foreground">{mal.length} registrerade mål för {ar} · {vy} · Alla statusar, inklusive utkast</p>
        </div>
      {innehall.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <p>Sammanställningen kunde inte hämtas. Inga siffror visas.</p>
          <Button variant="outline" size="sm" onClick={() => void innehall.refetch()}>Försök igen</Button>
        </div>
      ) : !r ? <p role="status" className="text-sm text-muted-foreground">Hämtar nyckeltal och aktiviteter…</p> : (
        <>
          <div className="grid gap-4 md:grid-cols-3 md:gap-6">
            {kort.map((k) => (
              <Button key={k.filter} variant="outline" aria-pressed={valt === k.filter}
                onClick={() => valt === k.filter ? stang() : setValt(k.filter)}
                className={cn("h-auto min-w-0 flex-col items-stretch gap-3 whitespace-normal rounded-md border-transparent bg-muted/40 p-4 text-left shadow-none hover:bg-muted", valt === k.filter && "border-primary bg-primary/5 ring-1 ring-primary/20")}>
                <span className="flex items-center justify-between gap-2"><span className="font-semibold">{k.titel}</span><k.ikon className={k.ton} /></span>
                <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className={cn("text-3xl font-bold tabular-nums", k.ton)}>{k.procent}%</span><span className="text-sm text-muted-foreground">{k.antal} av {r.totalt} mål</span></span>
                <span className="flex items-center justify-between text-xs text-muted-foreground"><span>Visa målen</span><ArrowRight /></span>
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
            <p><span className="font-semibold tabular-nums">{snitt(r.snittNyckeltal)}</span> nyckeltal per mål i snitt</p>
            <p><span className="font-semibold tabular-nums">{snitt(r.snittAktiviteter)}</span> aktiviteter per mål i snitt</p>
          </div>
          <p className="text-xs text-muted-foreground">Snitten inkluderar mål utan registrerade nyckeltal eller aktiviteter. Antalet säger inte något om innehållets kvalitet.</p>
          {valt && (
            <div className="border-t border-border pt-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-semibold">{rubrik} <span className="text-muted-foreground">· {valdaMal.length} mål</span></h3>
                <Button variant="ghost" size="icon" aria-label="Stäng mållistan" title="Stäng mållistan" onClick={stang}><X /></Button>
              </div>
              {valdaMal.length === 0 ? <p className="text-sm text-muted-foreground">Inga mål i den här gruppen.</p> : (
                <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                  {valdaMal.map((m) => (
                    <li key={m.id}>
                      <Link to="/mal/$malId" params={{ malId: m.id }} className="flex items-center justify-between gap-4 rounded-md px-2 py-3 transition-colors hover:bg-muted/50 focus-visible:outline focus-visible:outline-ring">
                        <div className="min-w-0">
                          <p className="break-words font-medium text-primary underline-offset-4 hover:underline">{m.titel}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{enhetNamn.get(m.enhet_id) ?? "Enhet"} · {antalPerMal.get(m.id)?.nyckeltal ?? 0} nyckeltal · {antalPerMal.get(m.id)?.aktiviteter ?? 0} aktiviteter</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3"><Badge variant="secondary" className="hidden sm:inline-flex">{statusNamn[m.status]}</Badge><ArrowRight className="h-4 w-4 text-muted-foreground" /></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}