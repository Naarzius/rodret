import { SANNOLIKHET_SKALA, KONSEKVENS_SKALA } from "@/lib/internkontroll";
import { useValtAr } from "@/lib/verksamhetsar";
import { VyRad } from "@/components/vy-rad";
import { useScope } from "@/lib/scope-context";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchOrganisationsenheter } from "@/lib/data";
import {
  fetchPlaner,
  fetchRisker,
  fetchAtgarderForPlan,
  rikstniva,
  RISK_NIVA_FARG,
  ATGARD_STATUS_LABEL,
  type Risk,
  type RiskAtgard,
} from "@/lib/internkontroll";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, ChevronRight } from "lucide-react";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/intern-kontroll/")({
  head: () => ({ meta: [
    { title: "Internkontrollens risköversikt | Rodret Organisationen" },
    { name: "description", content: "Samlad risköversikt för vald enhet och dess underenheter." },
    { property: "og:title", content: "Internkontrollens risköversikt | Rodret Organisationen" },
    { property: "og:description", content: "Samlad risköversikt för vald enhet och dess underenheter." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: InternKontrollIndex,
});

const KONSEKVENS_LABEL: Record<number, string> = Object.fromEntries([1, 2, 3, 4].map((n) => [n, `${n}. ${KONSEKVENS_SKALA[n].namn}`]));
const SANNOLIKHET_LABEL: Record<number, string> = Object.fromEntries([1, 2, 3, 4].map((n) => [n, `${n}. ${SANNOLIKHET_SKALA[n].namn}`]));

function InternKontrollIndex() {
  const perm = usePermissions();
  const [ar, setAr] = useValtAr();
  const { scope, scopedEnhetIds } = useScope();
  const valdEnhet = scope.mode === "enhet" ? scope.enhetId : null;

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });

  const tillgangligaEnheter = useMemo(
    () =>
      (orgs.data ?? []).filter(
        (o) => perm.isAdmin || perm.isGranskare || perm.accessibleEnhetIds.has(o.id),
      ),
    [orgs.data, perm.accessibleEnhetIds, perm.isAdmin, perm.isGranskare],
  );

  const synligaPlaner = (planer.data ?? []).filter(
    (p) => perm.isGranskare || perm.isAdmin || perm.accessibleEnhetIds.has(p.enhet_id),
  );
  const filtreradePlaner = (planer.data ?? []).filter((p) => scopedEnhetIds.has(p.enhet_id));

  const risker = useQuery({
    queryKey: ["ik-risker-index", filtreradePlaner.map((p) => p.id).join(",")],
    queryFn: async () => {
      const all = await Promise.all(filtreradePlaner.map((p) => fetchRisker(p.id)));
      return all.flat();
    },
    enabled: filtreradePlaner.length > 0,
  });

  const atgarder = useQuery({
    queryKey: ["ik-atg-index", filtreradePlaner.map((p) => p.id).join(",")],
    queryFn: async () => {
      const all = await Promise.all(filtreradePlaner.map((p) => fetchAtgarderForPlan(p.id)));
      return all.flat();
    },
    enabled: filtreradePlaner.length > 0,
  });

  const allaRisker = risker.data ?? [];
  const allaAtgarder = atgarder.data ?? [];

  // Enhetens namn (för display i riskkort när alla enheter visas)
  const orgById = new Map((orgs.data ?? []).map((o) => [o.id, o]));
  const planById = new Map(filtreradePlaner.map((p) => [p.id, p]));

  // Bygg hierarkisk struktur: Riskområde → Delområde → Risk[]
  type GroupRow = {
    riskomrade: string;
    delomraden: {
      delomrade: string;
      risker: (Risk & { atgarder: RiskAtgard[] })[];
    }[];
  };

  const grupper: GroupRow[] = useMemo(() => {
    const atgByRisk = new Map<string, RiskAtgard[]>();
    for (const a of allaAtgarder) {
      const arr = atgByRisk.get(a.risk_id) ?? [];
      arr.push(a);
      atgByRisk.set(a.risk_id, arr);
    }
    const map = new Map<string, Map<string, (Risk & { atgarder: RiskAtgard[] })[]>>();
    for (const r of allaRisker) {
      const rom = r.riskomrade?.trim() || "Övrigt";
      const del = r.delomrade?.trim() || "—";
      if (!map.has(rom)) map.set(rom, new Map());
      const m = map.get(rom)!;
      if (!m.has(del)) m.set(del, []);
      m.get(del)!.push({ ...r, atgarder: atgByRisk.get(r.id) ?? [] });
    }
    return [...map.entries()].map(([riskomrade, dels]) => ({
      riskomrade,
      delomraden: [...dels.entries()].map(([delomrade, risker]) => ({ delomrade, risker })),
    }));
  }, [allaRisker, allaAtgarder]);

  const rubrik = valdEnhet
    ? (orgById.get(valdEnhet)?.namn ?? "Vald enhet")
    : "Alla enheter (du har åtkomst till)";

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-sans text-xl font-extrabold text-foreground">
          Riskanalys <span className="text-muted-foreground">({rubrik})</span>
        </h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="w-[110px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>
          <VyRad className="" />
          <Link to="/intern-kontroll/riskanalys">
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Lägg till risk
            </Button>
          </Link>
        </div>
      </div>

      {/* Kolumnrubriker */}
      <div className="grid grid-cols-12 gap-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        <div className="col-span-3">Riskområden</div>
        <div className="col-span-3">Delområde</div>
        <div className="col-span-4">Risk</div>
        <div className="col-span-2">Åtgärder</div>
      </div>

      {grupper.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Inga risker registrerade{valdEnhet ? " för vald enhet" : ""} {ar}.{" "}
            <Link to="/intern-kontroll/riskanalys" className="text-brand-red underline">
              Kom igång
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {grupper.map((g) => {
            const totalRisker = g.delomraden.reduce((s, d) => s + d.risker.length, 0);
            return (
              <div
                key={g.riskomrade}
                className="grid grid-cols-12 gap-3 rounded-md border border-border bg-card p-3"
              >
                {/* Riskområde-kolumn */}
                <div className="col-span-3">
                  <div className="rounded-md border border-border bg-brand-cream/40 px-3 py-2">
                    <div className="text-sm font-bold text-foreground">{g.riskomrade}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {totalRisker} {totalRisker === 1 ? "risk" : "risker"}
                    </div>
                  </div>
                </div>

                {/* Övriga 3 kolumner: en rad per delområde-grupp */}
                <div className="col-span-9 space-y-3">
                  {g.delomraden.map((d) => (
                    <div key={d.delomrade} className="grid grid-cols-9 gap-3">
                      {/* Delområde */}
                      <div className="col-span-3">
                        <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-sm font-semibold">
                          {d.delomrade}
                        </div>
                      </div>

                      {/* Risker + åtgärder */}
                      <div className="col-span-6 space-y-2">
                        {d.risker.map((r) => {
                          const niva = rikstniva(r.sannolikhet, r.konsekvens);
                          const plan = planById.get(r.plan_id);
                          const enhet = plan ? orgById.get(plan.enhet_id) : null;
                          return (
                            <div key={r.id} className="grid grid-cols-6 gap-3">
                              {/* Risk */}
                              <Link
                                to="/intern-kontroll/risk/$riskId"
                                params={{ riskId: r.id }}
                                className="col-span-4 flex items-start gap-2 rounded-md border border-border bg-card px-3 py-2 transition-colors hover:border-brand-red/40 hover:shadow-sm"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-semibold text-foreground">
                                    {r.titel}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    {niva && (
                                      <span
                                        className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                                        style={{ background: RISK_NIVA_FARG[niva] }}
                                        title="Riskvärde"
                                      >
                                        {(r.sannolikhet ?? 0) * (r.konsekvens ?? 0)}
                                      </span>
                                    )}
                                    {r.konsekvens && (
                                      <span className="rounded bg-brand-cream/60 px-1.5 py-0.5 text-[10px] font-semibold text-brand-burgundy">
                                        {KONSEKVENS_LABEL[r.konsekvens]}
                                      </span>
                                    )}
                                    {r.sannolikhet && (
                                      <span className="rounded bg-brand-cream/60 px-1.5 py-0.5 text-[10px] font-semibold text-brand-burgundy">
                                        {SANNOLIKHET_LABEL[r.sannolikhet]}
                                      </span>
                                    )}
                                    {!valdEnhet && enhet && (
                                      <span className="text-[10px] text-muted-foreground">
                                        · {enhet.namn}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                              </Link>

                              {/* Åtgärder */}
                              <div className="col-span-2">
                                {r.atgarder.length === 0 ? (
                                  <Link
                                    to="/intern-kontroll/risk/$riskId"
                                    params={{ riskId: r.id }}
                                    className="flex h-full items-center justify-center rounded-md border border-dashed border-border px-2 py-2 text-[11px] text-muted-foreground hover:border-brand-red/40 hover:text-foreground"
                                  >
                                    <Plus className="mr-1 h-3 w-3" /> Lägg till
                                  </Link>
                                ) : (
                                  <div className="space-y-1">
                                    {r.atgarder.slice(0, 3).map((a) => (
                                      <Link
                                        key={a.id}
                                        to="/intern-kontroll/risk/$riskId"
                                        params={{ riskId: r.id }}
                                        className="block truncate rounded-md border border-border bg-card px-2 py-1 text-[11px] hover:border-brand-red/40"
                                        title={a.namn}
                                      >
                                        <span className="font-semibold">{a.namn}</span>
                                        <span className="ml-1 text-muted-foreground">
                                          · {ATGARD_STATUS_LABEL[a.status]}
                                        </span>
                                      </Link>
                                    ))}
                                    {r.atgarder.length > 3 && (
                                      <Link
                                        to="/intern-kontroll/risk/$riskId"
                                        params={{ riskId: r.id }}
                                        className="block text-center text-[10px] text-brand-red hover:underline"
                                      >
                                        +{r.atgarder.length - 3} till
                                      </Link>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
