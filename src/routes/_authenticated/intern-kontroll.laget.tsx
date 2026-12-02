import { useValtAr } from "@/lib/verksamhetsar";
import { VyRad } from "@/components/vy-rad";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OrgTreeLabel, useOrgCollapse } from "@/components/org-tree-label";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { fetchOrganisationsenheter } from "@/lib/data";
import type { Organisationsenhet } from "@/lib/data";
import {
  fetchIkAggregat,
  kmGenomforandeStatus,
  kvartalFor,
  kvartalForFrekvens,
  periodLage,
  PERIOD_LAGE_FARG,
  PERIOD_LAGE_LABEL,
  FREKVENS_LABEL,
  rikstniva,
  RISK_NIVA_FARG,
  type PeriodLage,
  type IkAggregatRad,
} from "@/lib/internkontroll";
import { ArSelectItems } from "@/components/ar-select-items";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/intern-kontroll/laget")({
  head: () => ({
    meta: [
      { title: "Läget i internkontrollen — Rodret" },
      {
        name: "description",
        content:
          "Årets internkontroll kvartal för kvartal och enhet för enhet — genomförda kontroller, förseningar och öppna avvikelser.",
      },
      { property: "og:title", content: "Läget i internkontrollen — Rodret" },
      {
        property: "og:description",
        content: "Samlad överblick över genomförda kontroller, förseningar och avvikelser.",
      },
    ],
  }),
  component: LagetPage,
  errorComponent: ({ error }) => (
    <div role="alert" className="p-6 text-sm text-destructive">
      Kunde inte ladda vyn: {error instanceof Error ? error.message : String(error)}
    </div>
  ),
  notFoundComponent: () => (
    <div className="p-6 text-sm text-muted-foreground">Sidan hittades inte.</div>
  ),
});

const KVARTAL = [1, 2, 3, 4];

type Lage = "klar" | "pagar" | "efter" | "ej_paborjad";

const LAGE_META: Record<Lage, { label: string; dot: string }> = {
  klar: { label: "Klar", dot: "bg-emerald-500" },
  pagar: { label: "Pågår", dot: "bg-sky-500" },
  efter: { label: "Ligger efter", dot: "bg-rose-500" },
  ej_paborjad: { label: "Ej påbörjad", dot: "bg-muted-foreground/50" },
};

type EnhetsRad = {
  enhet: Organisationsenhet;
  kmTotalt: number;
  kmKlara: number;
  forsenadeKm: number;
  oppnaAvvikelser: number;
  forsenadeAtgarder: number;
  lage: Lage;
};

function LagetPage() {
  const perm = usePermissions();
  const scope = useScope();
  const arController = perm.isAdmin || perm.isGranskare;
  const [ar, setAr] = useValtAr();
  const enhet = "alla" as string;

  const orgQ = useQuery({ queryKey: ["org-alla"], queryFn: fetchOrganisationsenheter });
  const aggQ = useQuery({ queryKey: ["ik-status", ar], queryFn: () => fetchIkAggregat(ar) });

  /** Enheter som ska räknas med: scope + eventuellt vald enhet. */
  const synligaEnhetIds = useMemo(() => {
    if (enhet !== "alla") return new Set([enhet]);
    return scope.scopedEnhetIds;
  }, [enhet, scope.scopedEnhetIds]);

  const rader = aggQ.data?.rader ?? [];
  const raderIScope = useMemo(
    () => rader.filter((r) => synligaEnhetIds.has(r.plan.enhet_id)),
    [rader, synligaEnhetIds],
  );

  return (
    <div className="space-y-5">
      {/* Gemensamma filter */}
      <div className="flex flex-wrap items-center gap-3">
        <VyRad className="" />
        <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
          <SelectTrigger className="w-[110px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <ArSelectItems />
          </SelectContent>
        </Select>
        {!arController && (
          <span className="text-xs text-muted-foreground">
            Du ser din egen enhet och dess underenheter.
          </span>
        )}
      </div>

      <Tabs defaultValue="kvartal">
        <TabsList className="h-11 gap-1 rounded-xl border border-border bg-card p-1 shadow-sm">
          <TabsTrigger
            value="kvartal"
            className="rounded-lg px-5 text-sm font-semibold text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow"
          >
            Per kvartal
          </TabsTrigger>
          <TabsTrigger
            value="enhet"
            className="rounded-lg px-5 text-sm font-semibold text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow"
          >
            Per enhet
          </TabsTrigger>
        </TabsList>


        <TabsContent value="kvartal" className="mt-5">
          <KvartalVy ar={ar} rader={raderIScope} orgs={orgQ.data ?? []} laddar={aggQ.isLoading} />
        </TabsContent>

        <TabsContent value="enhet" className="mt-5">
          <EnhetVy
            ar={ar}
            agg={aggQ.data ?? null}
            orgs={orgQ.data ?? []}
            synligaEnhetIds={synligaEnhetIds}
            laddar={orgQ.isLoading || aggQ.isLoading}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Per kvartal ---------------- */

function KvartalVy({
  ar,
  rader,
  orgs,
  laddar,
}: {
  ar: number;
  rader: IkAggregatRad[];
  orgs: Organisationsenhet[];
  laddar: boolean;
}) {
  const enhetById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);

  const grupper = useMemo(() => {
    const perEnhet = new Map<string, IkAggregatRad[]>();
    for (const r of rader) {
      const arr = perEnhet.get(r.plan.enhet_id) ?? [];
      arr.push(r);
      perEnhet.set(r.plan.enhet_id, arr);
    }
    return [...perEnhet.entries()]
      .map(([enhetId, rows]) => ({
        enhetId,
        namn: enhetById.get(enhetId)?.namn ?? "Okänd enhet",
        rows,
      }))
      .sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
  }, [rader, enhetById]);

  const kvartalsStatus = KVARTAL.map((q) => {
    const relevanta = rader.filter(
      (r) => r.km.status === "aktiv" && kvartalForFrekvens(r.km.frekvens).includes(q),
    );
    const klara = relevanta.filter((r) => {
      const l = periodLage(r.utforanden, q);
      return l === "klar" || l === "avvikelse";
    });
    const avvikelser = relevanta.filter((r) => periodLage(r.utforanden, q) === "avvikelse");
    return { q, totalt: relevanta.length, klara: klara.length, avvikelser: avvikelser.length };
  });

  const oppnaAtgarder = useMemo(() => {
    const sedda = new Set<string>();
    let n = 0;
    for (const r of rader) {
      for (const a of r.atgarder) {
        if (sedda.has(a.id)) continue;
        sedda.add(a.id);
        if (a.status !== "klar" && a.status !== "avbruten") n++;
      }
    }
    return n;
  }, [rader]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kvartalsStatus.map((k) => {
          const klart = k.totalt > 0 && k.klara === k.totalt;
          return (
            <Card key={k.q} className={cn(klart && "border-green-300 bg-green-50/60")}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-sm font-bold">Q{k.q}</span>
                  {klart ? (
                    <CheckCircle2 className="h-4 w-4 text-green-700" />
                  ) : k.avvikelser > 0 ? (
                    <AlertTriangle className="h-4 w-4 text-brand-red" />
                  ) : null}
                </div>
                <div className="mt-1 font-sans text-2xl font-extrabold">
                  {k.klara}
                  <span className="text-base font-semibold text-muted-foreground">/{k.totalt}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  genomförda kontroller
                  {k.avvikelser > 0 ? ` · ${k.avvikelser} avvikelser` : ""}
                </p>
              </CardContent>
            </Card>
          );
        })}
        <Card>
          <CardContent className="p-4">
            <span className="font-sans text-sm font-bold">Åtgärder</span>
            <div className="mt-1 font-sans text-2xl font-extrabold">{oppnaAtgarder}</div>
            <p className="text-xs text-muted-foreground">öppna åtgärder</p>
          </CardContent>
        </Card>
      </div>

      {laddar ? (
        <p className="text-sm text-muted-foreground">Laddar kontroller…</p>
      ) : grupper.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Inga kontrollmoment registrerade för {ar} inom vald enhet.
        </div>
      ) : (
        <div className="space-y-6">
          {grupper.map((g) => (
            <div key={g.enhetId} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-2.5">
                <span className="font-sans text-sm font-bold">{g.namn}</span>
                <span className="text-xs text-muted-foreground">{g.rows.length} kontrollmoment</span>
              </div>
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Kontrollmoment</th>
                    <th className="px-3 py-2 text-left font-semibold">Risk</th>
                    <th className="px-3 py-2 text-left font-semibold">Frekvens</th>
                    {KVARTAL.map((q) => (
                      <th key={q} className="w-16 px-2 py-2 text-center font-semibold">
                        Q{q}
                      </th>
                    ))}
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r) => {
                    const relevanta = kvartalForFrekvens(r.km.frekvens);
                    const niva = rikstniva(r.risk.sannolikhet, r.risk.konsekvens);
                    return (
                      <tr key={r.km.id} className="border-t border-border hover:bg-muted/40">
                        <td className="px-4 py-2 font-semibold">{r.km.namn}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex items-center gap-1.5">
                            {niva && (
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ background: RISK_NIVA_FARG[niva] }}
                              />
                            )}
                            <span className="text-muted-foreground">{r.risk.titel}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {FREKVENS_LABEL[r.km.frekvens]}
                        </td>
                        {KVARTAL.map((q) => {
                          const relevant = relevanta.includes(q);
                          const lage: PeriodLage = relevant ? periodLage(r.utforanden, q) : "saknas";
                          const antal = r.utforanden.filter((u) => kvartalFor(u) === q).length;
                          return (
                            <td key={q} className="px-2 py-2 text-center">
                              {relevant ? (
                                <span
                                  title={`Q${q}: ${PERIOD_LAGE_LABEL[lage]}${antal > 1 ? ` (${antal} tillfällen)` : ""}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ background: PERIOD_LAGE_FARG[lage] }}
                                >
                                  {antal > 1 ? antal : ""}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground/50">–</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-right">
                          <Link
                            to="/intern-kontroll/kontroll/$kmId"
                            params={{ kmId: r.km.id }}
                            search={{}}
                            className="inline-flex items-center text-brand-red hover:underline"
                            title="Öppna kontrollkort"
                          >
                            <ShieldCheck className="h-4 w-4" />
                          </Link>
                          <Link
                            to="/intern-kontroll/kontroll/$kmId"
                            params={{ kmId: r.km.id }}
                            search={{ redigera: true }}
                            className="ml-2 inline-flex items-center text-muted-foreground hover:text-foreground"
                            title="Redigera kontrollmomentet"
                          >
                            <Settings2 className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {(Object.keys(PERIOD_LAGE_LABEL) as PeriodLage[]).map((l) => (
          <span key={l} className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: PERIOD_LAGE_FARG[l] }} />
            {PERIOD_LAGE_LABEL[l]}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Per enhet ---------------- */

function EnhetVy({
  ar,
  agg,
  orgs,
  synligaEnhetIds,
  laddar,
}: {
  ar: number;
  agg: Awaited<ReturnType<typeof fetchIkAggregat>> | null;
  orgs: Organisationsenhet[];
  synligaEnhetIds: Set<string>;
  laddar: boolean;
}) {
  const [filter, setFilter] = useState<"alla" | Lage>("alla");
  const idag = new Date().toISOString().slice(0, 10);

  const rader = useMemo<EnhetsRad[]>(() => {
    if (!agg) return [];
    const perEnhet = new Map<string, EnhetsRad>();
    const ensure = (enhetId: string): EnhetsRad | null => {
      const enhet = orgs.find((o) => o.id === enhetId);
      if (!enhet) return null;
      let r = perEnhet.get(enhetId);
      if (!r) {
        r = {
          enhet,
          kmTotalt: 0,
          kmKlara: 0,
          forsenadeKm: 0,
          oppnaAvvikelser: 0,
          forsenadeAtgarder: 0,
          lage: "ej_paborjad",
        };
        perEnhet.set(enhetId, r);
      }
      return r;
    };

    for (const rad of agg.rader) {
      const r = ensure(rad.plan.enhet_id);
      if (!r) continue;
      if (rad.km.status !== "aktiv") continue;
      r.kmTotalt += 1;

      const senaste = rad.utforanden.map((u) => u.utford_datum).sort().at(-1) ?? null;
      const status = kmGenomforandeStatus(rad.km, senaste);
      if (status === "klar") r.kmKlara += 1;
      if (status === "forfallen") r.forsenadeKm += 1;

      const atgardadeUtforanden = new Set(
        rad.atgarder.map((a) => a.utforande_id).filter(Boolean) as string[],
      );
      for (const u of rad.utforanden) {
        const arAvvikelse = u.avvikelse || u.bedomning === "avvikelse";
        if (arAvvikelse && !atgardadeUtforanden.has(u.id)) r.oppnaAvvikelser += 1;
      }
    }

    const planById = new Map(agg.planer.map((p) => [p.id, p]));
    const riskById = new Map(agg.risker.map((r) => [r.id, r]));
    for (const a of agg.atgarder) {
      if (a.status !== "planerad" && a.status !== "pagaende") continue;
      if (!a.deadline || a.deadline >= idag) continue;
      const risk = riskById.get(a.risk_id);
      const plan = risk ? planById.get(risk.plan_id) : null;
      if (!plan) continue;
      const r = ensure(plan.enhet_id);
      if (r) r.forsenadeAtgarder += 1;
    }

    const ut: EnhetsRad[] = [];
    for (const r of perEnhet.values()) {
      if (!synligaEnhetIds.has(r.enhet.id)) continue;
      if (r.forsenadeKm > 0 || r.forsenadeAtgarder > 0) r.lage = "efter";
      else if (r.kmTotalt > 0 && r.kmKlara === r.kmTotalt) r.lage = "klar";
      else if (r.kmKlara > 0) r.lage = "pagar";
      else r.lage = "ej_paborjad";
      ut.push(r);
    }
    return ut;
  }, [agg, orgs, synligaEnhetIds, idag]);

  const visade = useMemo(
    () => (filter === "alla" ? rader : rader.filter((r) => r.lage === filter)),
    [rader, filter],
  );

  const { arOppen, toggle, oppnaAlla, stangAlla } = useOrgCollapse();

  const { flatRader, foraldrarIds } = useMemo(() => {
    const radMap = new Map(visade.map((r) => [r.enhet.id, r]));
    const childrenOf = new Map<string | null, Organisationsenhet[]>();
    for (const o of orgs) {
      const arr = childrenOf.get(o.parent_id) ?? [];
      arr.push(o);
      childrenOf.set(o.parent_id, arr);
    }
    for (const arr of childrenOf.values()) arr.sort((a, b) => a.sortering - b.sortering);

    const harRadIUnder = (node: Organisationsenhet): number => {
      let n = 0;
      for (const k of childrenOf.get(node.id) ?? []) {
        if (radMap.has(k.id)) n += 1;
        else n += harRadIUnder(k);
      }
      return n;
    };

    const result: { rad: EnhetsRad; djup: number; harBarn: boolean; antalBarn: number }[] = [];
    const foraldrar: string[] = [];
    const walk = (node: Organisationsenhet, djup: number) => {
      const rad = radMap.get(node.id);
      const antal = harRadIUnder(node);
      const harBarn = antal > 0;
      if (rad) {
        result.push({ rad, djup, harBarn, antalBarn: antal });
        if (harBarn) foraldrar.push(node.id);
        if (harBarn && !arOppen(node.id)) return;
      }
      for (const k of childrenOf.get(node.id) ?? []) walk(k, rad ? djup + 1 : djup);
    };
    for (const root of childrenOf.get(null) ?? []) walk(root, 0);

    const seen = new Set(result.map((r) => r.rad.enhet.id));
    for (const r of visade)
      if (!seen.has(r.enhet.id)) result.push({ rad: r, djup: 0, harBarn: false, antalBarn: 0 });
    return { flatRader: result, foraldrarIds: foraldrar };
  }, [visade, orgs, arOppen]);

  const kpi = useMemo(() => {
    const kmTotalt = rader.reduce((s, r) => s + r.kmTotalt, 0);
    const kmKlara = rader.reduce((s, r) => s + r.kmKlara, 0);
    return {
      kmTotalt,
      kmKlara,
      klar: rader.filter((r) => r.lage === "klar").length,
      pagar: rader.filter((r) => r.lage === "pagar").length,
      efter: rader.filter((r) => r.lage === "efter").length,
      ej: rader.filter((r) => r.lage === "ej_paborjad").length,
      avvikelser: rader.reduce((s, r) => s + r.oppnaAvvikelser, 0),
    };
  }, [rader]);

  const pct = kpi.kmTotalt === 0 ? 0 : Math.round((kpi.kmKlara / kpi.kmTotalt) * 100);

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="p-5">
          <div className="mb-2 flex items-baseline gap-2">
            <span className="font-sans text-3xl font-extrabold tabular-nums">{pct}%</span>
            <span className="text-sm text-muted-foreground">
              av kontrollerna genomförda {ar}
              {kpi.avvikelser > 0
                ? ` — ${kpi.avvikelser} avvikelse${kpi.avvikelser === 1 ? "" : "r"} utan åtgärd`
                : ""}
            </span>
          </div>
          <Progress value={pct} className="h-2" />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <FilterKort
          label="Klara"
          hjalp="Alla kontroller genomförda"
          value={kpi.klar}
          dot="bg-emerald-500"
          icon={CheckCircle2}
          aktiv={filter === "klar"}
          onClick={() => setFilter(filter === "klar" ? "alla" : "klar")}
        />
        <FilterKort
          label="Pågår"
          hjalp="Delvis genomfört"
          value={kpi.pagar}
          dot="bg-sky-500"
          icon={Clock}
          aktiv={filter === "pagar"}
          onClick={() => setFilter(filter === "pagar" ? "alla" : "pagar")}
        />
        <FilterKort
          label="Ligger efter"
          hjalp="Försenade kontroller/åtgärder"
          value={kpi.efter}
          dot="bg-rose-500"
          icon={AlertTriangle}
          aktiv={filter === "efter"}
          onClick={() => setFilter(filter === "efter" ? "alla" : "efter")}
        />
        <FilterKort
          label="Ej påbörjade"
          hjalp="Inget genomfört än"
          value={kpi.ej}
          dot="bg-muted-foreground/50"
          icon={ShieldCheck}
          aktiv={filter === "ej_paborjad"}
          onClick={() => setFilter(filter === "ej_paborjad" ? "alla" : "ej_paborjad")}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            {filter === "alla" ? "Enheter med internkontrollplan" : LAGE_META[filter].label}
            <span className="text-muted-foreground">({visade.length})</span>
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="text-xs" onClick={oppnaAlla}>
              Fäll ut alla
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => stangAlla(foraldrarIds)}
            >
              Fäll ihop alla
            </Button>
            {filter !== "alla" && (
              <Button variant="ghost" size="sm" onClick={() => setFilter("alla")}>
                Visa alla
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {laddar ? (
            <div className="flex items-center justify-center p-10 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Laddar…
            </div>
          ) : flatRader.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              Inga enheter med internkontrollplan för {ar} i den här vyn.
            </div>
          ) : (
            <div className="divide-y divide-border">
              <div className="hidden grid-cols-[1fr_120px_110px_110px_110px_32px] items-center gap-3 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
                <span>Enhet</span>
                <span className="text-right">Genomfört</span>
                <span className="text-right">Försenade</span>
                <span className="text-right">Avvikelser</span>
                <span className="text-right">Status</span>
                <span />
              </div>
              {flatRader.map(({ rad, djup, harBarn, antalBarn }) => (
                <div
                  key={rad.enhet.id}
                  className="grid grid-cols-1 items-center gap-2 px-5 py-3 transition-colors hover:bg-muted/50 md:grid-cols-[1fr_120px_110px_110px_110px_32px] md:gap-3"
                >
                  <div className="min-w-0">
                    <OrgTreeLabel
                      namn={rad.enhet.namn}
                      djup={djup}
                      harBarn={harBarn}
                      antalBarn={antalBarn}
                      oppen={arOppen(rad.enhet.id)}
                      onToggle={harBarn ? () => toggle(rad.enhet.id) : undefined}
                    />
                  </div>
                  <span className="text-sm tabular-nums text-foreground md:text-right">
                    {rad.kmKlara}/{rad.kmTotalt}
                  </span>
                  <span
                    className={`text-sm tabular-nums md:text-right ${
                      rad.forsenadeKm + rad.forsenadeAtgarder > 0
                        ? "font-semibold text-rose-600"
                        : "text-muted-foreground"
                    }`}
                  >
                    {rad.forsenadeKm + rad.forsenadeAtgarder}
                  </span>
                  <span
                    className={`text-sm tabular-nums md:text-right ${
                      rad.oppnaAvvikelser > 0 ? "font-semibold text-amber-600" : "text-muted-foreground"
                    }`}
                  >
                    {rad.oppnaAvvikelser}
                  </span>
                  <span className="flex items-center gap-2 text-sm md:justify-end">
                    <span className={`h-2 w-2 rounded-full ${LAGE_META[rad.lage].dot}`} />
                    {LAGE_META[rad.lage].label}
                  </span>
                  <ChevronRight className="hidden h-4 w-4 text-muted-foreground md:block" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FilterKort({
  label,
  hjalp,
  value,
  dot,
  icon: Icon,
  aktiv,
  onClick,
}: {
  label: string;
  hjalp: string;
  value: number;
  dot: string;
  icon: typeof CheckCircle2;
  aktiv: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border p-4 text-left transition-colors ${
        aktiv ? "border-brand-red bg-brand-red/5" : "border-border bg-card hover:bg-muted/50"
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-sans text-2xl font-extrabold tabular-nums">{value}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">{hjalp}</div>
    </button>
  );
}
