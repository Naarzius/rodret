import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { fetchDeadlines } from "@/lib/deadlines";
import { aktuellPeriod, periodFranKalender } from "@/lib/aktuell-period";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Loader2,
  Send,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchEkonomikommentarerForPeriod,
  fetchEnhetUppfoljningarForPeriod,
  fetchOrganisationsenheter,
  fetchProfiler,
  fetchUppfoljningarForPeriod,
  fetchVerksamhetsmal,
  sendPaminnelseTillEnhet,
} from "@/lib/data";
import type { Ekonomikommentar, EnhetUppfoljning, Organisationsenhet, Uppfoljning, Verksamhetsmal } from "@/lib/data";
import { PERIODER, PERIOD_LABEL } from "@/lib/types";
import type { AktivitetStatus, Period } from "@/lib/types";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/uppfoljning-status")({
  head: () => ({
    meta: [
      { title: "Inlämningsstatus — Rodret" },
      { name: "description", content: "Följ upp vilka enheter som har skickat in och vilka som har jobb kvar." },
    ],
  }),
  component: UppfoljningStatusPage,
});

type StatusNivag = "inskickad" | "redo" | "pabörjad" | "ej_pabörjad";

type EnhetsStatus = {
  enhet: Organisationsenhet;
  malTotalt: number;
  malKlara: number;
  ekonomiKlar: boolean;
  ekonomiPabörjad: boolean;
  aktivitetTotalt: number;
  aktivitetKlara: number;
  inskickad: EnhetUppfoljning | null;
  sistaAktivitet: string | null;
  status: StatusNivag;
};

const STATUS_META: Record<
  StatusNivag,
  { label: string; dot: string; sort: number }
> = {
  inskickad: { label: "Inskickad", dot: "bg-emerald-500", sort: 0 },
  redo: { label: "Redo att skicka in", dot: "bg-amber-500", sort: 1 },
  pabörjad: { label: "Påbörjad", dot: "bg-sky-500", sort: 2 },
  ej_pabörjad: { label: "Ej påbörjad", dot: "bg-rose-400", sort: 3 },
};

function UppfoljningStatusPage() {
  const { user } = useAuth();
  const perm = usePermissions();
  // Controller/ledning/strateggrupp ser hela Organisationen. Chefer ser sin egen gren.
  const arController = perm.isAdmin || perm.isGranskare;
  const qc = useQueryClient();
  const nu = new Date();
  const deadlineQ = useQuery({ queryKey: ["deadlines-alla"], queryFn: () => fetchDeadlines() });
  const [ar, setAr] = useValtAr();
  const [period, setPeriod] = useState<Period>(() => periodFranKalender(nu).period);
  const [valtManuellt, setValtManuellt] = useState(false);

  // Öppna sidan i den period som faktiskt är aktuell (styrs av registrerade deadlines)
  useEffect(() => {
    if (valtManuellt || !deadlineQ.data) return;
    const a = aktuellPeriod(deadlineQ.data);
    setPeriod(a.period);
    setAr(a.ar);
  }, [deadlineQ.data, valtManuellt]);
  const [filter, setFilter] = useState<"alla" | "ej_klara" | StatusNivag>("alla");
  const [busyEnhet, setBusyEnhet] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const orgQ = useQuery({ queryKey: ["org-alla"], queryFn: fetchOrganisationsenheter });
  const malQ = useQuery({ queryKey: ["mal-alla", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const upQ = useQuery({
    queryKey: ["upp-status", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });
  const ekQ = useQuery({
    queryKey: ["ek-status", ar, period],
    queryFn: () => fetchEkonomikommentarerForPeriod(ar, period),
  });
  const enhUpQ = useQuery({
    queryKey: ["enhet-up-status", ar, period],
    queryFn: () => fetchEnhetUppfoljningarForPeriod(ar, period),
  });
  const profilQ = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const aktQ = useQuery({
    queryKey: ["aktivitet-status", ar],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aktivitet")
        .select("id, mal_id, status");
      if (error) throw error;
      return (data ?? []) as { id: string; mal_id: string; status: AktivitetStatus }[];
    },
  });

  const loading =
    orgQ.isLoading || malQ.isLoading || upQ.isLoading || ekQ.isLoading || enhUpQ.isLoading;

  const statuser = useMemo<EnhetsStatus[]>(() => {
    const orgs = (orgQ.data ?? []).filter(
      (o) => arController || perm.accessibleEnhetIds.has(o.id),
    );
    const mal = malQ.data ?? [];
    const uf = upQ.data ?? [];
    const ek = ekQ.data ?? [];
    const enhUp = enhUpQ.data ?? [];
    const akt = aktQ.data ?? [];

    const malPerEnhet = new Map<string, Verksamhetsmal[]>();
    const enhetForMal = new Map<string, string>();
    for (const m of mal) {
      if (m.avslutad_at) continue;
      const arr = malPerEnhet.get(m.enhet_id) ?? [];
      arr.push(m);
      malPerEnhet.set(m.enhet_id, arr);
      enhetForMal.set(m.id, m.enhet_id);
    }

    const ufByMal = new Map<string, Uppfoljning>();
    for (const u of uf) ufByMal.set(u.mal_id, u);

    const ekByEnhet = new Map<string, Ekonomikommentar>();
    for (const e of ek) ekByEnhet.set(e.enhet_id, e);

    const inskByEnhet = new Map<string, EnhetUppfoljning>();
    for (const s of enhUp) inskByEnhet.set(s.enhet_id, s);

    const aktPerEnhet = new Map<string, { total: number; klara: number }>();
    for (const a of akt) {
      const enhetId = enhetForMal.get(a.mal_id);
      if (!enhetId) continue;
      const bucket = aktPerEnhet.get(enhetId) ?? { total: 0, klara: 0 };
      bucket.total += 1;
      if (a.status === "klar") bucket.klara += 1;
      aktPerEnhet.set(enhetId, bucket);
    }

    const rader: EnhetsStatus[] = [];
    for (const enhet of orgs) {
      const enhetId = enhet.id;
      const mv = malPerEnhet.get(enhetId) ?? [];
      const klara = mv.filter((m) => {
        const u = ufByMal.get(m.id);
        return !!u?.klarmarkerad_at;
      }).length;
      const ekRow = ekByEnhet.get(enhetId);
      const ekKlar = !!ekRow?.klarmarkerad_at;
      const ekPabörjad = !!ekRow?.kommentar && ekRow.kommentar.trim().length > 0;
      const insRow = inskByEnhet.get(enhetId) ?? null;
      const inskickad = insRow && insRow.inskickad_at ? insRow : null;
      const aktBucket = aktPerEnhet.get(enhetId) ?? { total: 0, klara: 0 };

      const alltKlart = mv.length > 0 && klara === mv.length && ekKlar;
      let status: StatusNivag;
      if (inskickad) status = "inskickad";
      else if (alltKlart) status = "redo";
      else if (klara > 0 || ekPabörjad) status = "pabörjad";
      else status = "ej_pabörjad";

      const tider: string[] = [];
      for (const m of mv) {
        const u = ufByMal.get(m.id);
        if (u?.updated_at) tider.push(u.updated_at);
      }
      if (ekRow?.klarmarkerad_at) tider.push(ekRow.klarmarkerad_at);
      const sista = tider.length ? tider.sort().at(-1)! : null;

      rader.push({
        enhet,
        malTotalt: mv.length,
        malKlara: klara,
        ekonomiKlar: ekKlar,
        ekonomiPabörjad: ekPabörjad,
        aktivitetTotalt: aktBucket.total,
        aktivitetKlara: aktBucket.klara,
        inskickad,
        sistaAktivitet: sista,
        status,
      });
    }

    rader.sort((a, b) => {
      const s = STATUS_META[a.status].sort - STATUS_META[b.status].sort;
      if (s !== 0) return s;
      return a.enhet.namn.localeCompare(b.enhet.namn, "sv");
    });
    return rader;
  }, [orgQ.data, malQ.data, upQ.data, ekQ.data, enhUpQ.data, aktQ.data, arController, perm.accessibleEnhetIds]);

  const visade =
    filter === "alla"
      ? statuser
      : filter === "ej_klara"
        ? statuser.filter((s) => s.status !== "inskickad")
        : statuser.filter((s) => s.status === filter);

  // Enkel lista rakt upp och ner: alla nivåer visas alltid, i organisationens ordning.
  const flatRader = useMemo(() => {
    const orgs = orgQ.data ?? [];
    const childrenOf = new Map<string | null, Organisationsenhet[]>();
    for (const o of orgs) {
      const key = o.parent_id ?? null;
      const arr = childrenOf.get(key) ?? [];
      arr.push(o);
      childrenOf.set(key, arr);
    }
    for (const arr of childrenOf.values()) {
      arr.sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn, "sv"));
    }
    const namnById = new Map(orgs.map((o) => [o.id, o.namn]));
    const radMap = new Map(visade.map((r) => [r.enhet.id, r]));
    const result: { rad: EnhetsStatus; djup: number; foralder: string | null }[] = [];
    const sett = new Set<string>();
    const walk = (node: Organisationsenhet, djup: number) => {
      sett.add(node.id);
      const rad = radMap.get(node.id);
      if (rad) {
        result.push({
          rad,
          djup,
          foralder: node.parent_id ? namnById.get(node.parent_id) ?? null : null,
        });
      }
      for (const k of childrenOf.get(node.id) ?? []) walk(k, rad ? djup + 1 : djup);
    };
    for (const root of childrenOf.get(null) ?? []) walk(root, 0);
    for (const r of visade)
      if (!sett.has(r.enhet.id)) result.push({ rad: r, djup: 0, foralder: null });
    return result;
  }, [visade, orgQ.data]);




  const kpi = useMemo(() => {
    const totalt = statuser.length;
    const inskickade = statuser.filter((s) => s.status === "inskickad").length;
    const redo = statuser.filter((s) => s.status === "redo").length;
    const pab = statuser.filter((s) => s.status === "pabörjad").length;
    const ej = statuser.filter((s) => s.status === "ej_pabörjad").length;
    return { totalt, inskickade, redo, pab, ej };
  }, [statuser]);

  const actorNamn = useMemo(() => {
    if (!user) return null;
    const p = (profilQ.data ?? []).find((x) => x.id === user.id);
    return (
      p?.namn ??
      (user.user_metadata as { full_name?: string } | undefined)?.full_name ??
      user.email ??
      null
    );
  }, [profilQ.data, user]);

  const skickaPaminnelse = async (rad: EnhetsStatus) => {
    setBusyEnhet(rad.enhet.id);
    try {
      const antal = await sendPaminnelseTillEnhet(rad.enhet.id, rad.enhet.namn, period, ar, actorNamn);
      if (antal === 0) toast.warning(`Inga mottagare hittades för ${rad.enhet.namn}`);
      else toast.success(`Påminnelse skickad till ${antal} person${antal === 1 ? "" : "er"}`);
      qc.invalidateQueries({ queryKey: ["notifikationer"] });
    } catch (e) {
      toast.error("Kunde inte skicka påminnelse", { description: (e as Error).message });
    } finally {
      setBusyEnhet(null);
    }
  };

  const skickaBulk = async () => {
    const ejKlara = statuser.filter((s) => s.status !== "inskickad");
    if (ejKlara.length === 0) {
      toast.info("Alla enheter är redan inskickade");
      return;
    }
    setBulkBusy(true);
    let ok = 0;
    let fail = 0;
    for (const rad of ejKlara) {
      try {
        await sendPaminnelseTillEnhet(rad.enhet.id, rad.enhet.namn, period, ar, actorNamn);
        ok++;
      } catch {
        fail++;
      }
    }
    setBulkBusy(false);
    toast.success(`Skickade påminnelser till ${ok} enhet${ok === 1 ? "" : "er"}${fail ? ` (${fail} misslyckades)` : ""}`);
    qc.invalidateQueries({ queryKey: ["notifikationer"] });
  };

  const progressPct = kpi.totalt === 0 ? 0 : Math.round((kpi.inskickade / kpi.totalt) * 100);

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      {/* Rubrik */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <ClipboardList className="h-3.5 w-3.5" />
            Inlämningsstatus
          </div>
          <h1 className="mt-1 font-sans text-2xl font-bold tracking-tight text-foreground">
            Vem har skickat in {PERIOD_LABEL[period]}?
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(ar)} onValueChange={(v) => { setValtManuellt(true); setAr(Number(v)); }}>
            <SelectTrigger className="h-9 w-[104px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={(v) => { setValtManuellt(true); setPeriod(v as Period); }}>
            <SelectTrigger className="h-9 w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PERIODER.map((p) => (
                <SelectItem key={p} value={p}>{PERIOD_LABEL[p]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Framsteg + filter i ett lugnt block */}
      <Card className="overflow-hidden">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="font-sans text-3xl font-bold tabular-nums">{progressPct}%</span>
                <span className="truncate text-sm text-muted-foreground">
                  inskickat · {kpi.inskickade} av {kpi.totalt} enheter
                  {arController ? " (hela Organisationen)" : " (din del av organisationen)"}
                </span>
              </div>
              <Progress value={progressPct} className="mt-2 h-1.5" />
            </div>
            {arController && (
              <Button
                size="sm"
                variant="outline"
                onClick={skickaBulk}
                disabled={bulkBusy || kpi.totalt === kpi.inskickade}
                className="shrink-0"
              >
                {bulkBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BellRing className="mr-2 h-4 w-4" />}
                Påminn alla som inte är klara
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <FilterChip
              label="Alla"
              value={kpi.totalt}
              aktiv={filter === "alla"}
              onClick={() => setFilter("alla")}
            />
            <FilterChip
              label="Inte inlämnade"
              value={kpi.totalt - kpi.inskickade}
              dot="bg-rose-400"
              aktiv={filter === "ej_klara"}
              onClick={() => setFilter(filter === "ej_klara" ? "alla" : "ej_klara")}
            />
            <FilterChip
              label="Inskickade"
              value={kpi.inskickade}
              dot="bg-emerald-500"
              aktiv={filter === "inskickad"}
              onClick={() => setFilter(filter === "inskickad" ? "alla" : "inskickad")}
            />
          </div>
        </CardContent>
      </Card>


      {/* Enhetslista */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-muted-foreground" />
            {filter === "alla"
              ? (arController ? "Alla enheter" : "Dina enheter")
              : filter === "ej_klara"
                ? "Inte inlämnade"
                : STATUS_META[filter].label}
            <span className="font-normal text-muted-foreground">({visade.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-10 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Laddar…
            </div>
          ) : visade.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              Inga enheter i den här statusen just nu.
            </div>
          ) : (
            <div>
              {/* Kolumnrubriker */}
              <div className="hidden grid-cols-[minmax(0,1fr)_5rem_6rem_10rem_9rem] items-center gap-x-4 border-b border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
                <div>Enhet</div>
                <div className="text-right">Mål</div>
                <div>Ekonomi</div>
                <div>Status</div>
                <div className="text-right">Åtgärd</div>
              </div>

              <ul className="divide-y divide-border/70">
                {flatRader.map(({ rad, djup, foralder }) => {
                  const meta = STATUS_META[rad.status];
                  return (
                    <li
                      key={rad.enhet.id}
                      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2 transition-colors hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_5rem_6rem_10rem_9rem] ${
                        djup <= 1 ? "font-semibold" : ""
                      }`}
                    >
                      <div
                        className="min-w-0"
                        style={{ paddingLeft: filter === "alla" ? `${Math.min(djup, 3) * 0.75}rem` : 0 }}
                      >
                        <span className="truncate text-sm">{rad.enhet.namn}</span>
                        {filter !== "alla" && foralder && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">{foralder}</span>
                        )}
                      </div>

                      <div className="hidden text-right text-xs tabular-nums md:block">
                        {rad.malTotalt > 0 ? (
                          <span className={rad.malKlara === rad.malTotalt ? "font-semibold text-emerald-600" : "text-foreground"}>
                            {rad.malKlara}/{rad.malTotalt}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>

                      <div className="hidden text-xs md:block">
                        {rad.ekonomiKlar ? (
                          <span className="font-semibold text-emerald-600">Klar</span>
                        ) : rad.ekonomiPabörjad ? (
                          <span className="text-foreground">Påbörjad</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>

                      <div className="col-span-2 flex min-w-0 items-center md:col-span-1">
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-2 py-0.5">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} aria-hidden />
                          <span className="truncate text-[11px] font-medium text-foreground">{meta.label}</span>
                        </span>
                      </div>

                      <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 md:col-start-auto md:row-start-auto">
                        {rad.status !== "inskickad" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => skickaPaminnelse(rad)}
                            disabled={busyEnhet === rad.enhet.id}
                            title="Skicka påminnelse"
                            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          >
                            {busyEnhet === rad.enhet.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <BellRing className="h-3.5 w-3.5" />
                            )}
                            <span className="ml-1.5 hidden sm:inline">Påminn</span>
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" asChild className="h-7 w-7 text-muted-foreground">
                          <Link to="/uppfoljningar" aria-label={`Öppna ${rad.enhet.namn}`}>
                            <ChevronRight className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>


      <p className="text-center text-xs text-muted-foreground">
        Påminnelser skickas som notiser i appen till användare med behörighet på enheten.
      </p>
    </div>
  );
}

function FilterChip({
  label,
  value,
  dot,
  icon: Icon,
  aktiv,
  onClick,
}: {
  label: string;
  value: number;
  dot?: string;
  icon?: typeof CheckCircle2;
  aktiv: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktiv}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
        aktiv
          ? "border-foreground/30 bg-foreground/8 text-foreground"
          : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      }`}
    >
      {dot && <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />}
      {Icon && <Icon className="h-3.5 w-3.5" />}
      <span>{label}</span>
      <span className="tabular-nums font-semibold text-foreground">{value}</span>
    </button>
  );
}

function formatRelativ(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just nu";
  if (min < 60) return `${min} min sedan`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h sedan`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} d sedan`;
  return new Date(iso).toLocaleDateString("sv-SE");
}
