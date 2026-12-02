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
  riskvarde,
  RISK_NIVA_FARG,
  RISK_NIVA_LABEL,
  RISK_STATUS_LABEL,
  type Risk,
  type RiskAtgard,
  type RiskNiva,
} from "@/lib/internkontroll";
import { Riskmatris } from "@/components/riskmatris";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Plus, ChevronRight, Search, ShieldCheck, X, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/intern-kontroll/riskanalys")({
  head: () => ({ meta: [
    { title: "Riskanalys | Rodret Organisationen" },
    { name: "description", content: "Riskmatris och registrerade risker för vald verksamhet." },
    { property: "og:title", content: "Riskanalys | Rodret Organisationen" },
    { property: "og:description", content: "Riskmatris och registrerade risker för vald verksamhet." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RiskanalysPage,
});

const NIVA_ORDER: RiskNiva[] = ["kritisk", "hog", "medium", "lag"];
type Gruppering = "riskomrade" | "enhet" | "ingen";

function RiskanalysPage() {
  const perm = usePermissions();
  const [ar, setAr] = useValtAr();
  const { scope, scopedEnhetIds } = useScope();
  const valdEnhet = scope.mode === "enhet" ? scope.enhetId : null;
  const [sok, setSok] = useState("");
  const [nivaFilter, setNivaFilter] = useState<RiskNiva | null>(null);
  const [cell, setCell] = useState<{ s: number; k: number } | null>(null);
  const [gruppering, setGruppering] = useState<Gruppering>("riskomrade");
  const [visaSkala, setVisaSkala] = useState(false);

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
    (p) => scopedEnhetIds.has(p.enhet_id),
  );
  const planIdsKey = synligaPlaner.map((p) => p.id).join(",");

  const risker = useQuery({
    queryKey: ["ik-risker", "enhetsvy", planIdsKey],
    queryFn: async () => {
      const alla = await Promise.all(synligaPlaner.map((p) => fetchRisker(p.id)));
      return alla.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const atgarder = useQuery({
    queryKey: ["ik-atgarder-alla", "enhetsvy", planIdsKey],
    queryFn: async () => {
      const alla = await Promise.all(synligaPlaner.map((p) => fetchAtgarderForPlan(p.id)));
      return alla.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const risklista = risker.data ?? [];

  const atgardsMap = useMemo(() => {
    const m = new Map<string, RiskAtgard[]>();
    for (const a of atgarder.data ?? []) {
      if (!m.has(a.risk_id)) m.set(a.risk_id, []);
      m.get(a.risk_id)!.push(a);
    }
    return m;
  }, [atgarder.data]);

  const enhetForPlan = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of synligaPlaner) {
      const o = (orgs.data ?? []).find((x) => x.id === p.enhet_id);
      m.set(p.id, o?.namn ?? "—");
    }
    return m;
  }, [synligaPlaner, orgs.data]);

  // Sök-filtrering (basen både för matrisen och listan)
  const sokta = useMemo(() => {
    const q = sok.trim().toLowerCase();
    if (!q) return risklista;
    return risklista.filter(
      (r) =>
        r.titel.toLowerCase().includes(q) ||
        (r.riskomrade ?? "").toLowerCase().includes(q) ||
        (r.delomrade ?? "").toLowerCase().includes(q) ||
        (r.beskrivning ?? "").toLowerCase().includes(q),
    );
  }, [risklista, sok]);

  // Nivå- och cellfilter gäller bara listan
  const filtrerad = useMemo(() => {
    return sokta
      .filter((r) => {
        if (nivaFilter && rikstniva(r.sannolikhet, r.konsekvens) !== nivaFilter) return false;
        if (cell && (r.sannolikhet !== cell.s || r.konsekvens !== cell.k)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (riskvarde(b.sannolikhet, b.konsekvens) ?? -1) -
          (riskvarde(a.sannolikhet, a.konsekvens) ?? -1),
      );
  }, [sokta, nivaFilter, cell]);

  const perNiva = useMemo(() => {
    const per: Record<RiskNiva, number> = { kritisk: 0, hog: 0, medium: 0, lag: 0 };
    let obedomda = 0;
    let tillIkp = 0;
    for (const r of sokta) {
      const n = rikstniva(r.sannolikhet, r.konsekvens);
      if (n) per[n]++;
      else obedomda++;
      if (r.till_ikp) tillIkp++;
    }
    return { per, obedomda, tillIkp };
  }, [sokta]);

  // Gruppering av listan
  const grupper = useMemo(() => {
    if (gruppering === "ingen") return [{ rubrik: "", risker: filtrerad }];
    const m = new Map<string, Risk[]>();
    for (const r of filtrerad) {
      const key =
        gruppering === "riskomrade"
          ? r.riskomrade || "Övrigt"
          : (enhetForPlan.get(r.plan_id) ?? "—");
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(r);
    }
    return [...m.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([rubrik, rs]) => ({ rubrik, risker: rs }));
  }, [filtrerad, gruppering, enhetForPlan]);

  const harFilter = !!nivaFilter || !!cell || sok.trim() !== "";
  const rensa = () => {
    setNivaFilter(null);
    setCell(null);
    setSok("");
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <div className="font-hand text-base text-brand-red leading-none">Riskanalys</div>
          <h2 className="font-sans text-xl font-extrabold">Riskbild {ar}</h2>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="w-[100px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>

          <VyRad className="" />

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={sok}
              onChange={(e) => setSok(e.target.value)}
              placeholder="Sök i risker…"
              className="w-[220px] bg-card pl-8"
            />
          </div>

          <Link to="/intern-kontroll/risk/ny">
            <Button className="shadow-sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Registrera ny risk
            </Button>
          </Link>


        </div>
      </div>

      {/* Matris + nivåfilter */}
      <div className="grid gap-5 lg:grid-cols-[auto_minmax(260px,1fr)]">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="mb-3 text-xs text-muted-foreground">
            Klicka på en ruta i matrisen för att se just de riskerna i listan nedan.
          </p>
          <Riskmatris
            risker={sokta}
            showSammanstallning={false}
            vald={cell}
            onCellClick={(s, k) => {
              setCell(cell && cell.s === s && cell.k === k ? null : { s, k });
              setNivaFilter(null);
            }}
          />
        </div>

        <div className="space-y-2">
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Totalt
            </div>
            <div className="font-serif text-2xl font-semibold leading-tight">
              {sokta.length} <span className="text-base italic text-brand-burgundy">risker</span>
            </div>
          </div>

          {NIVA_ORDER.map((n) => {
            const aktiv = nivaFilter === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setNivaFilter(aktiv ? null : n);
                  setCell(null);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg border bg-card px-3 py-2 text-left transition-all hover:shadow-sm",
                  aktiv ? "border-transparent shadow-sm" : "border-border",
                )}
                style={aktiv ? { boxShadow: `0 0 0 2px ${RISK_NIVA_FARG[n]}` } : undefined}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-8 rounded-sm"
                    style={{ background: RISK_NIVA_FARG[n] }}
                  />
                  <span className="text-sm font-medium">{RISK_NIVA_LABEL[n]}</span>
                </span>
                <span className="font-serif text-base font-semibold tabular-nums">
                  {perNiva.per[n]}
                </span>
              </button>
            );
          })}

          <div className="flex items-center justify-between rounded-lg border border-brand-burgundy/25 bg-card px-3 py-2">
            <span className="flex items-center gap-2 text-sm text-brand-burgundy">
              <ShieldCheck className="h-4 w-4" /> Till internkontrollplan
            </span>
            <span className="font-serif text-base font-semibold tabular-nums">
              {perNiva.tillIkp}
            </span>
          </div>

          {perNiva.obedomda > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
              <span>Ej bedömda</span>
              <span className="tabular-nums">{perNiva.obedomda}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setVisaSkala((v) => !v)}
            className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold text-brand-red hover:underline"
          >
            <Info className="h-3.5 w-3.5" />
            {visaSkala ? "Dölj bedömningsskala" : "Visa bedömningsskala"}
          </button>
          {visaSkala && (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="grid grid-cols-[20px_1fr_1fr] gap-x-3 border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <span />
                <span>Konsekvens</span>
                <span>Sannolikhet</span>
              </div>
              <div className="px-3 py-1">
                {[4, 3, 2, 1].map((n) => (
                  <div
                    key={n}
                    className="grid grid-cols-[20px_1fr_1fr] items-baseline gap-x-3 border-t border-border py-1.5 text-xs first:border-t-0"
                  >
                    <span className="text-center font-serif font-semibold">{n}</span>
                    <span>
                      {KONSEKVENS_SKALA[n].namn}
                    </span>
                    <span className="text-muted-foreground">
                      {SANNOLIKHET_SKALA[n].namn}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lista */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-sans text-base font-bold">
            {filtrerad.length} {filtrerad.length === 1 ? "risk" : "risker"}
          </h3>

          {nivaFilter && (
            <FilterChip
              label={RISK_NIVA_LABEL[nivaFilter]}
              farg={RISK_NIVA_FARG[nivaFilter]}
              onClear={() => setNivaFilter(null)}
            />
          )}
          {cell && (
            <FilterChip
              label={`Sannolikhet ${cell.s} × Konsekvens ${cell.k}`}
              onClear={() => setCell(null)}
            />
          )}
          {sok.trim() !== "" && (
            <FilterChip label={`”${sok.trim()}”`} onClear={() => setSok("")} />
          )}
          {harFilter && (
            <button
              type="button"
              onClick={rensa}
              className="text-xs font-semibold text-brand-red hover:underline"
            >
              Rensa alla filter
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Gruppera efter</span>
            <Select value={gruppering} onValueChange={(v) => setGruppering(v as Gruppering)}>
              <SelectTrigger className="w-[150px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="riskomrade">Riskområde</SelectItem>
                <SelectItem value="enhet">Enhet</SelectItem>
                <SelectItem value="ingen">Ingen — bara lista</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtrerad.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {harFilter
                ? "Inga risker matchar filtret."
                : "Inga risker registrerade för det här året."}
            </p>
            {harFilter ? (
              <button
                type="button"
                onClick={rensa}
                className="mt-2 text-sm font-semibold text-brand-red hover:underline"
              >
                Rensa filter
              </button>
            ) : (
              <Link
                to="/intern-kontroll/risk/ny"
                className="mt-2 inline-block text-sm font-semibold text-brand-red hover:underline"
              >
                Registrera din första risk
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {grupper.map((g) => (
              <div key={g.rubrik || "alla"}>
                {g.rubrik && (
                  <div className="mb-2 flex items-center gap-2">
                    <h4 className="font-sans text-xs font-bold uppercase tracking-wide text-brand-burgundy">
                      {g.rubrik}
                    </h4>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {g.risker.length}
                    </span>
                  </div>
                )}
                <div className="space-y-2">
                  {g.risker.map((r) => (
                    <RiskRad
                      key={r.id}
                      r={r}
                      atgarder={atgardsMap.get(r.id) ?? []}
                      enhet={enhetForPlan.get(r.plan_id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  farg,
  onClear,
}: {
  label: string;
  farg?: string;
  onClear: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold hover:bg-muted"
    >
      {farg && <span className="h-2.5 w-2.5 rounded-full" style={{ background: farg }} />}
      {label}
      <X className="h-3 w-3 text-muted-foreground" />
    </button>
  );
}

function RiskRad({
  r,
  atgarder,
  enhet,
}: {
  r: Risk;
  atgarder: RiskAtgard[];
  enhet: string | undefined;
}) {
  const n = rikstniva(r.sannolikhet, r.konsekvens);
  const v = riskvarde(r.sannolikhet, r.konsekvens);
  const klara = atgarder.filter((a) => a.status === "klar").length;

  return (
    <Link
      to="/intern-kontroll/risk/$riskId"
      params={{ riskId: r.id }}
      className="group flex items-stretch overflow-hidden rounded-lg border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md"
    >
      <div className="w-1.5 shrink-0" style={{ background: n ? RISK_NIVA_FARG[n] : "#d4d4d4" }} />
      <div className="flex flex-1 items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{r.titel}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {r.riskomrade && <span>{r.riskomrade}</span>}
            {r.delomrade && <span>· {r.delomrade}</span>}
            {enhet && <span>· {enhet}</span>}
            <span className="rounded bg-muted px-1.5 py-0.5">{RISK_STATUS_LABEL[r.status]}</span>
            {r.till_ikp && (
              <span className="inline-flex items-center gap-0.5 rounded bg-brand-burgundy/10 px-1.5 py-0.5 font-semibold text-brand-burgundy">
                <ShieldCheck className="h-3 w-3" /> IKP
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {atgarder.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {klara}/{atgarder.length} åtgärd{atgarder.length === 1 ? "" : "er"}
            </div>
          )}
          {n && v !== null && (
            <span
              className="shrink-0 rounded px-2 py-1 text-sm font-bold text-white"
              style={{ background: RISK_NIVA_FARG[n] }}
              title={RISK_NIVA_LABEL[n]}
            >
              {v}
            </span>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}
