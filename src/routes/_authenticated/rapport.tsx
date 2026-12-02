import { sparaFil } from "@/lib/spara-fil";
import { RikTextVisning, RichText } from "@/components/rik-text";
import { Stycken } from "@/components/stycken";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { DelaRapportDialog } from "@/components/dela-rapport-dialog";

import { sorteraHierarkiskt } from "@/lib/org-tree";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState } from "react";
import { useScope } from "@/lib/scope-context";
import { PageHeader, PageContent } from "@/components/page-header";
import {
  fetchAffarsplansmal,
  fetchEkonomikommentarerForPeriod,
  fetchEnheter,
  fetchEnhetUppfoljningarForPeriod,
  fetchMalomraden,
  fetchOrganisationsenheter,
  fetchUppfoljningarForPeriod,
  fetchVerksamhetsmal,
  descendantsOf,
  raknaMaluppfyllelse,
  fetchFramtidsbilder,
  sparaFramtidsbild,
  type AvslutadUtfall,
} from "@/lib/data";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrafikljusBadge } from "@/components/trafikljus";
import { type Period } from "@/lib/types";
import {
  Printer,
  FileSpreadsheet,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
  
  ChevronDown,
  ChevronRight,
  FileText,
  FileType,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { aiSammanfattaRapport } from "@/lib/ai-rapportsammanfattning.functions";
import { rikTextTillPlain } from "@/lib/rik-text";
import * as XLSX from "xlsx";
import { Link } from "@tanstack/react-router";
import orgLogo from "@/assets/org-logo.png.asset.json";
import { RAPPORT_PERIODER, periodInfo, rapportFilnamn } from "@/lib/rapport-mall";
import { laddaNerWordRapport, skapaWordRapportBlob } from "@/lib/rapport-word";
import {
  beraknaExecSummary,
  beraknaTrend,
  byggBrodsmula,
  foregaendePeriod,
  varstaStatus,
} from "@/lib/rapport-analys";
import { PERIOD_SHORT } from "@/lib/types";
import { TrendingUp, TrendingDown, Minus, ChevronsUpDown } from "lucide-react";
import {
  hamtaArkiv,
  sparaIArkivet,
  laddaNerArkiverad,
  raderaArkiverad,
  type ArkivRad,
} from "@/lib/rapport-arkiv";
import { Archive, Download, Trash2, Save } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { ArSelectItems } from "@/components/ar-select-items";
import { PeriodLasKnapp, PeriodLasBanner } from "@/components/period-las";


/* ── Search params (delbar URL) ────────────────────────────────────────── */
const rapportSearch = z.object({
  visa: fallback(z.boolean(), false).default(false),
  period: fallback(z.string(), "T1").default("T1"),
  ar: fallback(z.number().int(), 2026).default(2026),
  enhet: fallback(z.string(), "hela").default("hela"),
});

/** Sätts när användaren själv väljer omfattning i rapportens väljare. */
let manuelltValdEnhet: string | null = null;

export const Route = createFileRoute("/_authenticated/rapport")({
  validateSearch: zodValidator(rapportSearch),
  component: RapportPage,
});

function RapportPage() {
  const { visa, period, ar, enhet } = Route.useSearch();
  const p = (period as Period) ?? "T1";
  const { scope, loading: scopeLoading } = useScope();
  const navigate = useNavigate({ from: "/rapport" });

  // Rapporten följer alltid den globala enhetsväljaren, om man inte själv
  // har valt en annan enhet i rapportens egen väljare under sessionen.
  useEffect(() => {
    if (scopeLoading) return;
    if (manuelltValdEnhet !== null) return;
    const globalt = scope.mode === "enhet" ? scope.enhetId : "hela";
    if (globalt !== enhet) {
      navigate({ search: (s: any) => ({ ...s, enhet: globalt }), replace: true });
    }
  }, [scopeLoading, scope, enhet, navigate]);

  return visa ? (
    <Rapportvy period={p} ar={ar} enhetFilter={enhet} />
  ) : (
    <Landningsvy period={p} ar={ar} enhetFilter={enhet} />
  );
}

/* ── Landningsvy ───────────────────────────────────────────────────────── */

function Landningsvy({
  period,
  ar,
  enhetFilter,
}: {
  period: Period;
  ar: number;
  enhetFilter: string;
}) {
  const navigate = useNavigate({ from: "/rapport" });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });

  const enhetsOptions = sorteraHierarkiskt((orgs.data ?? []).filter((o) => o.niva >= 2));

  const skapa = () =>
    navigate({ search: { visa: true, period, ar, enhet: enhetFilter } });

  const valdEnhetNamn =
    enhetFilter === "hela"
      ? "Hela organisationen"
      : enhetsOptions.find((o) => o.id === enhetFilter)?.namn ?? "Vald enhet";

  return (
    <>
      <PageHeader
        eyebrow="Rapport"
        title="Skapa rapport"
        description="Välj period och omfattning – vi sätter samman rapporten åt dig."
      />
      <PageContent>
        <div className="mx-auto max-w-2xl space-y-6">
          {/* Överst: animerad illustration + sammanfattning */}
          <div>
            <div className="relative flex items-center gap-6 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-brand-red-soft/40 via-card to-card p-6">
              <div className="w-32 shrink-0 sm:w-40">
                <RapportAnimation />
              </div>

              <div className="relative min-w-0 flex-1">
                <p className="font-hand text-xl text-brand-red">Din rapport</p>
                <h2 className="mt-0.5 font-sans text-lg font-extrabold tracking-tight">
                  {periodInfo(period).lang} {ar}
                </h2>
                <p className="mt-0.5 font-serif text-sm text-muted-foreground">{valdEnhetNamn}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">

                  {[
                    "Framsida",
                    "Sammanfattning",
                    "Ekonomi",
                    "Verksamhetsmål",
                    "Målområden",
                  ].map((t, i) => (
                    <span
                      key={t}
                      className="rapport-chip rounded-full border border-border/70 bg-card px-2.5 py-0.5 font-sans text-[11px] font-semibold text-muted-foreground"
                      style={{ animationDelay: `${0.15 * i}s` }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Valen */}
          <div className="space-y-6">
            <Card className="border-border/70 shadow-sm">
              <CardContent className="space-y-6 p-6 md:p-7">
                <ValRad
                  nummer={1}
                  titel="Period"
                  beskrivning="Vilken uppföljningscykel gäller rapporten?"
                >
                  <Select
                    value={period}
                    onValueChange={(v) =>
                      navigate({ search: (s: any) => ({ ...s, period: v, visa: false }), replace: true })
                    }
                  >
                    <SelectTrigger className="bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RAPPORT_PERIODER.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.lang}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </ValRad>

                <ValRad
                  nummer={2}
                  titel="Omfattning"
                  beskrivning="Hela koncernen eller en specifik del av verksamheten."
                >
                  <EnhetTreeSelect
                    enheter={enhetsOptions}
                    value={enhetFilter}
                    onChange={(v: string) => {
                      manuelltValdEnhet = v;
                      navigate({ search: (s: any) => ({ ...s, enhet: v, visa: false }), replace: true });
                    }}
                    allValue="hela"
                    allLabel="Hela organisationen (koncernen)"
                  />

                </ValRad>

                <ValRad
                  nummer={3}
                  titel="År"
                  beskrivning="Vilket verksamhetsår gäller rapporten?"
                >
                  <Select
                    value={String(ar)}
                    onValueChange={(v) =>
                      navigate({
                        search: (s: any) => ({ ...s, ar: Number(v), visa: false }),
                        replace: true,
                      })
                    }
                  >
                    <SelectTrigger className="bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <ArSelectItems />
                    </SelectContent>
                  </Select>
                </ValRad>

                <div className="border-t border-border pt-5">
                  <Button
                    size="lg"
                    onClick={skapa}
                    className="w-full transition-transform hover:scale-[1.02]"
                  >
                    <FileText className="mr-2 h-4 w-4" /> Skapa rapport
                  </Button>
                </div>
              </CardContent>
            </Card>

            <ArkivLista />
          </div>
        </div>
      </PageContent>
    </>
  );
}

/* Animerad illustration: ett rapportark som skriver sig självt och stämplas. */
function RapportAnimation() {
  return (
    <div className="relative mx-auto w-full max-w-[240px]">
      <svg viewBox="0 0 300 210" className="w-full" role="img" aria-label="Rapport skapas">
        {/* bakre ark */}
        <g className="rap-sheet rap-sheet-b">
          <rect x="58" y="26" width="150" height="168" rx="10" fill="var(--card)" stroke="var(--border)" />
        </g>
        <g className="rap-sheet rap-sheet-c">
          <rect x="66" y="22" width="150" height="168" rx="10" fill="var(--card)" stroke="var(--border)" />
        </g>
        {/* främre ark */}
        <g className="rap-sheet rap-sheet-a">
          <rect x="76" y="16" width="152" height="172" rx="10" fill="var(--card)" stroke="var(--border)" />
          {/* rubrikrad */}
          <rect x="92" y="34" width="70" height="9" rx="4" fill="var(--brand-red)" className="rap-line" style={{ animationDelay: "0.2s" }} />
          <rect x="92" y="52" width="110" height="6" rx="3" fill="var(--border)" className="rap-line" style={{ animationDelay: "0.4s" }} />
          {/* stapeldiagram */}
          <rect x="92" y="106" width="14" height="26" rx="3" fill="var(--brand-teal)" className="rap-bar" style={{ animationDelay: "0.7s" }} />
          <rect x="112" y="94" width="14" height="38" rx="3" fill="var(--brand-green)" className="rap-bar" style={{ animationDelay: "0.85s" }} />
          <rect x="132" y="82" width="14" height="50" rx="3" fill="var(--brand-red)" className="rap-bar" style={{ animationDelay: "1s" }} />
          <rect x="152" y="98" width="14" height="34" rx="3" fill="var(--org-yellow)" className="rap-bar" style={{ animationDelay: "1.15s" }} />
          {/* textrader */}
          <rect x="92" y="146" width="120" height="6" rx="3" fill="var(--border)" className="rap-line" style={{ animationDelay: "1.3s" }} />
          <rect x="92" y="160" width="96" height="6" rx="3" fill="var(--border)" className="rap-line" style={{ animationDelay: "1.45s" }} />
          <rect x="92" y="174" width="66" height="6" rx="3" fill="var(--border)" className="rap-line" style={{ animationDelay: "1.6s" }} />
        </g>
        {/* stämpel */}
        <g className="rap-stamp">
          <circle cx="206" cy="158" r="26" fill="none" stroke="var(--brand-red)" strokeWidth="3" />
          <path d="M194 158 l9 9 l18 -19" fill="none" stroke="var(--brand-red)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>

      <style>{`
        @keyframes rapIn { from { opacity:0; transform: translateY(14px) rotate(-4deg);} to {opacity:1; transform:none;} }
        @keyframes rapLine { from { opacity:0; transform: translateX(-8px);} to {opacity:1; transform:none;} }
        @keyframes rapBar { from { opacity:0; transform: scaleY(0.1);} to {opacity:1; transform:none;} }
        @keyframes rapStamp { 0% {opacity:0; transform: scale(1.9) rotate(-16deg);} 70% {opacity:1; transform: scale(0.94) rotate(-8deg);} 100% {opacity:1; transform: scale(1) rotate(-8deg);} }
        @keyframes rapFloat { 0%,100% { transform: translateY(0);} 50% { transform: translateY(-5px);} }
        @keyframes rapChip { from {opacity:0; transform: translateY(6px);} to {opacity:1; transform:none;} }
        .rap-sheet { transform-box: fill-box; transform-origin: center; }
        .rap-sheet-a { animation: rapIn .7s cubic-bezier(.22,1,.36,1) both, rapFloat 5s ease-in-out 1.6s infinite; }
        .rap-sheet-b { animation: rapIn .7s cubic-bezier(.22,1,.36,1) .15s both; opacity:.55; }
        .rap-sheet-c { animation: rapIn .7s cubic-bezier(.22,1,.36,1) .08s both; opacity:.8; }
        .rap-line { animation: rapLine .5s ease-out both; }
        .rap-bar { transform-box: fill-box; transform-origin: bottom; animation: rapBar .55s cubic-bezier(.22,1,.36,1) both; }
        .rap-stamp { transform-box: fill-box; transform-origin: center; animation: rapStamp .7s cubic-bezier(.22,1,.36,1) 1.8s both; }
        .rapport-chip { animation: rapChip .5s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .rap-sheet-a, .rap-sheet-b, .rap-sheet-c, .rap-line, .rap-bar, .rap-stamp, .rapport-chip {
            animation: none !important; opacity: 1 !important; transform: none !important;
          }
        }
      `}</style>
    </div>
  );
}

function ValRad({
  nummer,
  titel,
  beskrivning,
  children,
}: {
  nummer: number;
  titel: string;
  beskrivning: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-sm font-bold text-primary-foreground">
        {nummer}
      </div>
      <div className="flex-1">
        <div className="font-sans text-base font-semibold">{titel}</div>
        <p className="mb-2 font-serif text-sm text-muted-foreground">{beskrivning}</p>
        {children}
      </div>
    </div>
  );
}

/* ── Rapportvy ─────────────────────────────────────────────────────────── */

function Rapportvy({
  period,
  ar,
  enhetFilter,
}: {
  period: Period;
  ar: number;
  enhetFilter: string;
}) {
  const navigate = useNavigate({ from: "/rapport" });

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const enheter = useQuery({ queryKey: ["enhet"], queryFn: fetchEnheter });
  const malomraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const mal = useQuery({ queryKey: ["mal", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const uppf = useQuery({
    queryKey: ["uppf", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });
  const ekon = useQuery({
    queryKey: ["ekon", ar, period],
    queryFn: () => fetchEkonomikommentarerForPeriod(ar, period),
  });
  const enhetUppf = useQuery({
    queryKey: ["enhet_uppf", ar, period],
    queryFn: () => fetchEnhetUppfoljningarForPeriod(ar, period),
  });
  const framtidsbilder = useQuery({
    queryKey: ["framtidsbild", ar],
    queryFn: () => fetchFramtidsbilder(ar),
  });

  const uppfMap = new Map((uppf.data ?? []).map((u) => [u.mal_id, u]));
  const ekonMap = new Map((ekon.data ?? []).map((e) => [e.enhet_id, e]));
  const enhUppfMap = new Map((enhetUppf.data ?? []).map((e) => [e.enhet_id, e]));
  const enhetById = new Map((enheter.data ?? []).map((e) => [e.id, e]));
  const orgById = new Map((orgs.data ?? []).map((o) => [o.id, o]));

  const scopeSet = useMemo(() => {
    if (enhetFilter === "hela") return null;
    return descendantsOf(enhetFilter, orgs.data ?? []);
  }, [enhetFilter, orgs.data]);

  const malIFokus = (mal.data ?? []).filter((m) => !scopeSet || scopeSet.has(m.enhet_id));

  const enhetLabel =
    enhetFilter === "hela" ? "Organisationen Koncernen" : orgById.get(enhetFilter)?.namn ?? "";
  const ansvarigChef =
    enhetFilter === "hela" ? null : orgById.get(enhetFilter)?.chef ?? null;
  const info = periodInfo(period);

  // Enheter i scope som har någon form av kommentar
  const enheterISkop = useMemo(() => {
    const list = (orgs.data ?? [])
      .filter((o) => (!scopeSet ? o.niva >= 2 : scopeSet.has(o.id)))
      .filter((o) => o.niva >= 2);
    return sorteraHierarkiskt(list);
  }, [orgs.data, scopeSet]);

  const overgripandeKommentarer = enheterISkop
    .map((o) => ({ enhet: o, kommentar: enhUppfMap.get(o.id)?.overgripande_kommentar ?? null }))
    .filter((x) => !!x.kommentar);

  const ekonomiKommentarer = enheterISkop
    .map((o) => ({ enhet: o, kommentar: ekonMap.get(o.id)?.kommentar ?? null }))
    .filter((x) => !!x.kommentar);


  const basNiva = enhetFilter === "hela" ? 1 : orgById.get(enhetFilter)?.niva ?? 1;
  const underenheter = enheterISkop.filter((o) => o.id !== enhetFilter);

  const delaLank = typeof window !== "undefined" ? window.location.href : "";


  return (
    <>
      <PageHeader
        eyebrow="Rapport"
        title={`${info.lang} · ${ar}`}
        description={enhetLabel}
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                navigate({ search: { visa: false, period, ar, enhet: enhetFilter } })
              }
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Ändra val
            </Button>
            <DelaRapportDialog
              rapportTitel={`${info.lang} ${ar} · ${enhetLabel}`}
              lank={delaLank}
            />

            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" /> Skriv ut
            </Button>
            <SparaMeny
              onWord={async () => {
                const s = { total: 0, gron: 0, gul: 0, rod: 0, ingen: 0 };
                for (const m of malIFokus) {
                  s.total++;
                  const st = uppfMap.get(m.id)?.status ?? "ingen";
                  s[st as keyof typeof s]++;
                }
                try {
                  await laddaNerWordRapport({
                    period,
                    ar,
                    enhetLabel,
                    ekonomikommentar:
                      enhetFilter !== "hela"
                        ? ekonMap.get(enhetFilter)?.kommentar ?? null
                        : null,
                    mal: malIFokus,
                    uppfMap,
                    enhetById,
                    affars: affars.data ?? [],
                    stats: s,
                    ansvarigChef,
                    malomraden: malomraden.data ?? [],
                    overgripandeKommentarer,
                    ekonomiKommentarer,
                  });
                  toast.success("Word-rapport nedladdad");
                } catch (e) {
                  toast.error("Kunde inte skapa Word-rapport", {
                    description: e instanceof Error ? e.message : "",
                  });
                }
              }}
              onPdf={() => {
                toast.info("Välj 'Spara som PDF' i utskriftsdialogen");
                setTimeout(() => window.print(), 200);
              }}
            />
            <PeriodLasKnapp ar={ar} period={period} etikett={`${info.lang} ${ar}`} />
            <ArkiveraKnapp
              period={period}
              ar={ar}
              enhetFilter={enhetFilter}
              enhetLabel={enhetLabel}
              byggWord={async () => {
                const s = { total: 0, gron: 0, gul: 0, rod: 0, ingen: 0 };
                for (const m of malIFokus) {
                  s.total++;
                  const st = uppfMap.get(m.id)?.status ?? "ingen";
                  s[st as keyof typeof s]++;
                }
                return await skapaWordRapportBlob({
                  period,
                  ar,
                  enhetLabel,
                  ekonomikommentar:
                    enhetFilter !== "hela"
                      ? ekonMap.get(enhetFilter)?.kommentar ?? null
                      : null,
                  mal: malIFokus,
                  uppfMap,
                  enhetById,
                  affars: affars.data ?? [],
                  stats: s,
                  ansvarigChef,
                  malomraden: malomraden.data ?? [],
                  overgripandeKommentarer,
                  ekonomiKommentarer,
                });
              }}
            />

          </div>
        }
      />

      <PageContent>
        <div className="print-area rapport mx-auto max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm md:p-12">
          {/* 1. Framsida */}
          <div className="-mx-8 -mt-8 mb-10 rounded-t-lg bg-brand-red px-8 py-8 text-primary-foreground md:-mx-12 md:-mt-12 md:px-12 md:py-10">
            <div className="flex items-center gap-3">
              <img src={orgLogo.url} alt="Organisationen" className="h-8 w-auto brightness-0 invert" />
              <div className="font-hand text-2xl text-primary-foreground">Rodret</div>
            </div>
            <div className="mt-6">
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/75">
                Rapporten gäller
              </div>
              <h1 className="mt-1 font-sans text-4xl font-extrabold leading-tight text-primary-foreground md:text-5xl">
                {enhetLabel}
              </h1>
              <div className="mt-1 font-sans text-lg font-semibold text-primary-foreground/90">
                {info.lang} {ar}
              </div>

            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-primary-foreground/25 pt-4 text-sm text-primary-foreground/80">
              <span>
                <span className="uppercase tracking-wide">Utskriven:</span>{" "}
                <span className="font-sans text-primary-foreground">
                  {new Date().toLocaleDateString("sv-SE", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              </span>
              {ansvarigChef && (
                <span>
                  <span className="uppercase tracking-wide">Ansvarig:</span>{" "}
                  <span className="font-sans text-primary-foreground">{ansvarigChef}</span>
                </span>
              )}
              <span>
                <span className="uppercase tracking-wide">Antal mål:</span>{" "}
                <span className="font-sans text-primary-foreground">{malIFokus.length}</span>
              </span>
            </div>
          </div>


          <div className="mb-6"><PeriodLasBanner ar={ar} period={period} etikett={`${info.lang} ${ar}`} /></div>
          {/* Innehåll */}
          <nav className="mb-10 border-b border-border pb-5 no-print">
            <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Så läser du rapporten
            </div>
            <ol className="mt-2 grid gap-x-6 gap-y-1 font-sans text-sm sm:grid-cols-2">
              <li><a href="#sammanfattning" className="hover:underline">1. Sammanfattning för {enhetLabel}</a></li>
              {underenheter.length > 0 && (
                <li><a href="#underenheter" className="hover:underline">2. Per område och underenhet</a></li>
              )}
              <li><a href="#mal" className="hover:underline">{underenheter.length > 0 ? 3 : 2}. Verksamhetsmålen i detalj</a></li>
            </ol>
          </nav>

          {/* 1. Sammanfattning för vald enhet */}
          <RapportDel id="sammanfattning" nummer={1} titel={`Sammanfattning för ${enhetLabel}`}
            ingress="Läget i korthet: hur det går med målen och hur ekonomin ser ut.">
            <StatusRad counts={raknaStatus(malIFokus, uppfMap)} />
            <div className="mt-8 space-y-6">
              <KommentarRuta
                rubrik="Verksamheten"
                text={enhetFilter !== "hela" ? enhUppfMap.get(enhetFilter)?.overgripande_kommentar ?? null : null}
                tom="Ingen sammanfattande kommentar om målen för perioden."
              />
              <KommentarRuta
                rubrik="Ekonomin"
                text={enhetFilter !== "hela" ? ekonMap.get(enhetFilter)?.kommentar ?? null : null}
                tom="Ingen ekonomikommentar för perioden."
              />
            </div>
            <AffarsmalBidrag enhetLabel={enhetLabel} mal={malIFokus} affars={affars.data ?? []} uppfMap={uppfMap} />
            <MaluppfyllelseSektion mal={malIFokus} />
            <div className="mt-6">
              <AiRapportSammanfattning
                rubrik={`${info.lang} ${ar} · ${enhetLabel}`}
                byggKontext={() =>
                  byggRapportKontext({
                    mal: malIFokus,
                    uppfMap,
                    enhetById,
                    affars: affars.data ?? [],
                    malomraden: malomraden.data ?? [],
                    ekonomiKommentarer,
                    overgripandeKommentarer,
                    framtidsbilder: framtidsbilder.data ?? [],
                    enheterISkop,
                  })
                }
              />
            </div>
          </RapportDel>

          {/* 2. Per område / underenhet */}
          {underenheter.length > 0 && (
            <RapportDel id="underenheter" nummer={2} titel="Per område och underenhet"
              ingress="Varje område och underenhet med sitt läge för målen och sina egna kommentarer.">
              <div className="space-y-6">
                {underenheter.map((u) => {
                  const ids = descendantsOf(u.id, orgs.data ?? []);
                  const egnaMal = malIFokus.filter((m) => ids.has(m.enhet_id));
                  return (
                    <div key={u.id}
                      className="break-inside-avoid border-t border-border pt-5 first:border-t-0 first:pt-0"
                      style={{ marginLeft: `${Math.max(0, u.niva - basNiva - 1) * 20}px` }}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-sans text-base font-bold">{u.namn}</div>
                          <div className="font-sans text-xs text-muted-foreground">
                            {u.chef ? `Ansvarig: ${u.chef} · ` : ""}{egnaMal.length} mål
                          </div>
                        </div>
                        <StatusPrickar counts={raknaStatus(egnaMal, uppfMap)} />
                      </div>
                      <div className="mt-3 space-y-4">
                        <KommentarText rubrik="Verksamheten" text={enhUppfMap.get(u.id)?.overgripande_kommentar ?? null} />
                        <KommentarText rubrik="Ekonomin" text={ekonMap.get(u.id)?.kommentar ?? null} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </RapportDel>
          )}

          {/* 3. Framtidsbild + verksamhetsmål */}
          <RapportDel id="mal" nummer={underenheter.length > 0 ? 3 : 2} titel="Verksamhetsmålen i detalj"
            ingress="Målen sorterade efter målområde och affärsmål. Färgen till vänster visar läget.">
            <FramtidsbildSektion ar={ar} enheter={enheterISkop} enhetFilter={enhetFilter} />
            <div className="mt-8">
              <MalomradesSektioner
                malomraden={malomraden.data ?? []}
                affars={affars.data ?? []}
                mal={malIFokus}
                uppfMap={uppfMap}
                enhetById={enhetById}
              />
            </div>
          </RapportDel>

          {malIFokus.length === 0 && (
            <p className="mt-8 font-serif text-muted-foreground">
              Inga verksamhetsmål i vald enhet och år.
            </p>
          )}

          <div className="mt-12 hidden border-t border-border pt-3 text-xs text-muted-foreground print:block">
            Rodret – Exempelbolaget · Rapport genererad {new Date().toLocaleString("sv-SE")}
          </div>
        </div>

      </PageContent>
    </>
  );
}

/* ── Rapportens byggstenar ─────────────────────────────────────────────── */

function HallbarhetStampel() {
  return (
    <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-status-green/40 px-1.5 py-px align-middle font-sans text-[10px] font-semibold uppercase tracking-wide text-status-green">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
      Hållbarhet
    </span>
  );
}

function AffarsmalBidrag({
  enhetLabel, mal, affars, uppfMap,
}: {
  enhetLabel: string;
  mal: { id: string; affarsplansmal_id: string | null; har_hallbarhet?: boolean }[];
  affars: { id: string; titel: string; sortering: number }[];
  uppfMap: Map<string, { status: string }>;
}) {
  if (affars.length === 0) return null;
  const sorted = [...affars].sort((a, b) => a.sortering - b.sortering);
  const rader = sorted.map((ap) => {
    const koppl = mal.filter((m) => m.affarsplansmal_id === ap.id);
    return { ap, antal: koppl.length, c: raknaStatus(koppl, uppfMap) };
  });
  const bidrar = rader.filter((r) => r.antal > 0);
  const ej = rader.filter((r) => r.antal === 0);
  const tot = raknaStatus(mal, uppfMap);
  const hallb = mal.filter((m) => m.har_hallbarhet).length;
  const lage =
    mal.length === 0 ? "" :
    tot.rod > tot.gron ? " Flera mål kräver åtgärd." :
    tot.gron >= mal.length / 2 ? " De flesta målen går enligt plan." :
    " Läget är blandat.";
  return (
    <div className="mt-10">
      <h3 className="font-sans text-lg font-bold">Så bidrar vi till affärsmålen</h3>
      <p className="mt-1 font-sans text-sm text-muted-foreground">
        {enhetLabel} bidrar till {bidrar.length} av bolagets {affars.length} affärsmål.{lage}
      </p>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {bidrar.map(({ ap, antal, c }) => (
          <li key={ap.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[1fr_6rem_10rem]">
            <span className="font-sans text-sm font-medium">{ap.titel}</span>
            <span className="text-right font-sans text-xs text-muted-foreground sm:text-left">
              {antal} {antal === 1 ? "mål" : "mål"}
            </span>
            <div className="col-span-2 flex h-2 overflow-hidden rounded-full bg-muted sm:col-span-1">
              {(["gron", "gul", "rod", "ingen"] as const).map((k) =>
                c[k] > 0 ? (
                  <div key={k} style={{ width: `${(c[k] / antal) * 100}%` }}
                    className={k === "gron" ? "bg-status-green" : k === "gul" ? "bg-status-yellow" : k === "rod" ? "bg-status-red" : "bg-status-neutral/50"} />
                ) : null,
              )}
            </div>
          </li>
        ))}
      </ul>
      {ej.length > 0 && (
        <p className="mt-3 font-sans text-xs text-muted-foreground">
          <span className="font-semibold">Inga mål kopplade till:</span> {ej.map((r) => r.ap.titel).join(" · ")}
        </p>
      )}
      {mal.length > 0 && (
        <p className="mt-3 inline-flex items-center font-sans text-sm text-foreground/80">
          {hallb} av {mal.length} mål har ett hållbarhetsperspektiv.
          {hallb > 0 && <HallbarhetStampel />}
        </p>
      )}
    </div>
  );
}

const statusText = (s: string) =>
  s === "gron" ? "På rätt spår" : s === "gul" ? "Osäkert läge" : s === "rod" ? "Kräver åtgärd" : "Ej rapporterat";

const STRIPE = {
  gron: "border-l-status-green",
  gul: "border-l-status-yellow",
  rod: "border-l-status-red",
  ingen: "border-l-status-neutral",
} as const;

type StatusCounts = { gron: number; gul: number; rod: number; ingen: number };

function raknaStatus(
  mal: { id: string }[],
  uppfMap: Map<string, { status: string }>,
): StatusCounts {
  const c: StatusCounts = { gron: 0, gul: 0, rod: 0, ingen: 0 };
  for (const m of mal) {
    const st = (uppfMap.get(m.id)?.status ?? "ingen") as keyof StatusCounts;
    c[st in c ? st : "ingen"]++;
  }
  return c;
}

function RapportDel({
  id, nummer, titel, ingress, children,
}: { id: string; nummer: number; titel: string; ingress?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-24 first:mt-0">
      <div className="mb-5 flex items-start gap-4 border-b border-border pb-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-sm font-bold text-primary-foreground">
          {nummer}
        </span>
        <div>
          <h2 className="font-sans text-2xl font-bold leading-tight">{titel}</h2>
          {ingress && <p className="mt-1 font-sans text-sm text-muted-foreground">{ingress}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function StatusRad({ counts }: { counts: StatusCounts }) {
  const rutor = [
    { k: "gron", label: "På rätt spår", cls: "bg-status-green-bg text-status-green" },
    { k: "gul", label: "Osäkert läge", cls: "bg-status-yellow-bg text-status-yellow" },
    { k: "rod", label: "Kräver åtgärd", cls: "bg-status-red-bg text-status-red" },
    { k: "ingen", label: "Ej rapporterat", cls: "bg-status-neutral-bg text-status-neutral" },
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {rutor.map((r) => (
        <div key={r.k} className={"rounded-lg px-4 py-3 " + r.cls}>
          <div className="font-sans text-3xl font-extrabold leading-none">{counts[r.k]}</div>
          <div className="mt-1 font-sans text-xs font-semibold">{r.label}</div>
        </div>
      ))}
    </div>
  );
}

function StatusPrickar({ counts }: { counts: StatusCounts }) {
  const d = [
    { k: "gron", cls: "bg-status-green", t: "på rätt spår" },
    { k: "gul", cls: "bg-status-yellow", t: "osäkra" },
    { k: "rod", cls: "bg-status-red", t: "kräver åtgärd" },
    { k: "ingen", cls: "bg-status-neutral", t: "ej rapporterade" },
  ] as const;
  return (
    <div className="flex items-center gap-3 font-sans text-sm">
      {d.map((x) => (
        <span key={x.k} className="inline-flex items-center gap-1.5" title={`${counts[x.k]} ${x.t}`}>
          <span className={"h-2.5 w-2.5 rounded-full " + x.cls} />
          <span className="font-semibold tabular-nums">{counts[x.k]}</span>
        </span>
      ))}
    </div>
  );
}

function KommentarRuta({ rubrik, text, tom }: { rubrik: string; text: string | null; tom: string }) {
  return (
    <div>
      <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{rubrik}</div>
      {text ? (
        <RikTextVisning text={text} className="font-serif text-[15px] leading-relaxed text-foreground" />
      ) : (
        <p className="font-sans text-sm italic text-muted-foreground">{tom}</p>
      )}
    </div>
  );
}

function KommentarText({ rubrik, text }: { rubrik: string; text: string | null }) {
  return (
    <div>
      <div className="mb-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{rubrik}</div>
      {text ? (
        <RikTextVisning text={text} className="font-serif text-sm leading-relaxed text-foreground/90" />
      ) : (
        <p className="font-sans text-sm italic text-muted-foreground">Ingen kommentar.</p>
      )}
    </div>
  );
}

/* ── Vår framtidsbild ──────────────────────────────────────────────────── */

function FramtidsbildSektion({
  ar,
  enheter,
  enhetFilter,
}: {
  ar: number;
  enheter: { id: string; namn: string }[];
  enhetFilter: string;
}) {
  const qc = useQueryClient();
  const { kanRedigeraMal } = usePermissions();
  const bilder = useQuery({
    queryKey: ["framtidsbild", ar],
    queryFn: () => fetchFramtidsbilder(ar),
  });
  const byEnhet = new Map((bilder.data ?? []).map((b) => [b.enhet_id, b]));

  const [redigerar, setRedigerar] = useState(false);
  const [utkast, setUtkast] = useState("");
  const [sparar, setSparar] = useState(false);

  const egen = enhetFilter !== "hela" ? byEnhet.get(enhetFilter) ?? null : null;
  const farRedigera = enhetFilter !== "hela" && kanRedigeraMal(enhetFilter);

  const medText = enheter
    .map((e) => ({ enhet: e, text: byEnhet.get(e.id)?.text ?? null }))
    .filter((x) => !!x.text && x.text!.trim() !== "");

  const spara = async () => {
    setSparar(true);
    try {
      await sparaFramtidsbild(enhetFilter, ar, utkast);
      await qc.invalidateQueries({ queryKey: ["framtidsbild", ar] });
      setRedigerar(false);
      toast.success("Framtidsbilden sparad");
    } catch (e) {
      toast.error("Kunde inte spara framtidsbilden", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setSparar(false);
    }
  };

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-sans text-xl font-bold">Framtidsbilden (Vår verksamhet 2028)</h2>
        {farRedigera && !redigerar && (
          <Button
            variant="outline"
            size="sm"
            className="no-print"
            onClick={() => {
              setUtkast(egen?.text ?? "");
              setRedigerar(true);
            }}
          >
            {egen?.text ? "Redigera framtidsbild" : "Skriv framtidsbild"}
          </Button>
        )}
      </div>

      {redigerar ? (
        <div className="no-print space-y-3">
          <RichText
            value={utkast}
            onChange={(e) => setUtkast(e.target.value)}
            placeholder="Beskriv enhetens framtidsbild – vart är vi på väg?"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={spara} disabled={sparar}>
              {sparar ? "Sparar…" : "Spara"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRedigerar(false)}>
              Avbryt
            </Button>
          </div>
        </div>
      ) : medText.length === 0 ? (
        <p className="font-serif text-sm italic text-muted-foreground">
          Ingen framtidsbild registrerad för {ar}.
        </p>
      ) : (
        <div className="space-y-4">
          {medText.map(({ enhet, text }) => (
            <div key={enhet.id} className="rounded-md border border-border/70 p-4">
              <div className="mb-1 font-sans text-sm font-semibold">{enhet.namn}</div>
              <RikTextVisning text={text} className="font-serif text-sm text-foreground/90" />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ── AI-sammanfattning av hela rapporten ───────────────────────────────── */

function byggRapportKontext(args: {
  mal: { id: string; titel: string; beskrivning: string | null; enhet_id: string; affarsplansmal_id: string | null }[];
  uppfMap: Map<string, { status: string; kommentar?: string | null }>;
  enhetById: Map<string, { namn: string }>;
  affars: { id: string; titel: string; malomrade_id: string | null }[];
  malomraden: { id: string; titel: string }[];
  ekonomiKommentarer: { enhet: { namn: string }; kommentar: string | null }[];
  overgripandeKommentarer: { enhet: { namn: string }; kommentar: string | null }[];
  framtidsbilder: { enhet_id: string; text: string | null }[];
  enheterISkop: { id: string; namn: string }[];
}) {
  const rader: string[] = [];
  const statusText = (s: string) =>
    s === "gron" ? "Grön (på rätt spår)" : s === "gul" ? "Gul (osäkert läge)" : s === "rod" ? "Röd (kräver åtgärd)" : "Ej rapporterat";
  const apById = new Map(args.affars.map((a) => [a.id, a]));
  const omrById = new Map(args.malomraden.map((o) => [o.id, o]));
  const enhetNamn = new Map(args.enheterISkop.map((e) => [e.id, e.namn]));

  const fb = args.framtidsbilder.filter((f) => f.text && enhetNamn.has(f.enhet_id));
  if (fb.length) {
    rader.push("## Framtidsbild");
    for (const f of fb) {
      rader.push(`${enhetNamn.get(f.enhet_id)}: ${rikTextTillPlain(f.text)}`);
    }
  }

  if (args.ekonomiKommentarer.length) {
    rader.push("\n## Ekonomikommentarer");
    for (const e of args.ekonomiKommentarer) {
      rader.push(`${e.enhet.namn}: ${rikTextTillPlain(e.kommentar)}`);
    }
  }

  if (args.overgripandeKommentarer.length) {
    rader.push("\n## Övergripande kommentarer");
    for (const e of args.overgripandeKommentarer) {
      rader.push(`${e.enhet.namn}: ${rikTextTillPlain(e.kommentar)}`);
    }
  }

  const stats = { gron: 0, gul: 0, rod: 0, ingen: 0 } as Record<string, number>;
  rader.push("\n## Verksamhetsmål");
  for (const m of args.mal) {
    const u = args.uppfMap.get(m.id);
    const st = u?.status ?? "ingen";
    stats[st] = (stats[st] ?? 0) + 1;
    const ap = m.affarsplansmal_id ? apById.get(m.affarsplansmal_id) : null;
    const omr = ap?.malomrade_id ? omrById.get(ap.malomrade_id) : null;
    rader.push(
      [
        `- Mål: ${m.titel}`,
        `  Enhet: ${args.enhetById.get(m.enhet_id)?.namn ?? "—"}`,
        omr ? `  Målområde: ${omr.titel}` : null,
        (() => { const n = ((m as { beror_malomrade_ids?: string[] | null }).beror_malomrade_ids ?? []).map((id) => omrById.get(id)?.titel).filter(Boolean); return n.length ? `  Berör även: ${n.join(", ")}` : null; })(),
        ap ? `  Affärsmål: ${ap.titel}` : null,
        m.beskrivning ? `  Beskrivning: ${rikTextTillPlain(m.beskrivning)}` : null,
        `  Status: ${statusText(st)}`,
        u?.kommentar ? `  Kommentar: ${rikTextTillPlain(u.kommentar)}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  rader.unshift(
    `Antal mål: ${args.mal.length} (grön ${stats.gron ?? 0}, gul ${stats.gul ?? 0}, röd ${stats.rod ?? 0}, ej rapporterat ${stats.ingen ?? 0}).\n`,
  );

  return rader.join("\n");
}

function AiRapportSammanfattning({
  rubrik,
  byggKontext,
}: {
  rubrik: string;
  byggKontext: () => string;
}) {
  const [text, setText] = useState<string | null>(null);
  const [laddar, setLaddar] = useState(false);
  const kor = useServerFn(aiSammanfattaRapport);

  const generera = async () => {
    setLaddar(true);
    try {
      const kontext = byggKontext();
      const res = await kor({ data: { rubrik, kontext } });
      setText(res.sammanfattning);
    } catch (e) {
      toast.error("Kunde inte skapa AI-sammanfattning", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setLaddar(false);
    }
  };

  return (
    <section className="mb-10 rounded-lg border border-brand-red/30 bg-brand-red/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-red" />
          <h2 className="font-sans text-lg font-bold">AI-sammanfattning av rapporten</h2>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="no-print"
          onClick={generera}
          disabled={laddar}
        >
          {laddar ? "AI sammanfattar…" : text ? "Gör om sammanfattningen" : "Sammanfatta rapporten"}
        </Button>
      </div>
      {text ? (
        <>
          <Stycken className="mt-3 font-serif text-sm leading-relaxed text-foreground/90" text={text} />
          <p className="mt-3 text-xs italic text-muted-foreground">
            Denna text är skapad av AI utifrån rapportens innehåll. Kontrollera alltid mot
            underlaget nedan.
          </p>
        </>
      ) : (
        <p className="mt-2 font-serif text-sm text-muted-foreground">
          Låt AI läsa hela rapporten och skriva en kort överblick – framtidsbild, ekonomi och
          målens läge i några meningar.
        </p>
      )}
    </section>
  );
}

/* ── Verksamhetsmål: målområde → affärsmål → mål ───────────────────────── */


function MalomradesSektioner({
  malomraden,
  affars,
  mal,
  uppfMap,
  enhetById,
}: {
  malomraden: { id: string; titel: string; beskrivning: string | null; sortering: number }[];
  affars: {
    id: string;
    titel: string;
    beskrivning: string | null;
    malomrade_id: string | null;
    sortering: number;
  }[];
  mal: {
    id: string;
    titel: string;
    beskrivning: string | null;
    enhet_id: string;
    agare: string | null;
    affarsplansmal_id: string | null;
  }[];
  uppfMap: Map<string, { status: string; kommentar?: string | null }>;
  enhetById: Map<string, { namn: string }>;
}) {

  const omraden = [...malomraden].sort((a, b) => a.sortering - b.sortering);
  // Visa bara affärsmål som faktiskt har verksamhetsmål i rapportens omfattning.
  const anvandaApIds = new Set(mal.map((m) => m.affarsplansmal_id).filter(Boolean) as string[]);
  const relevanta = affars.filter((a) => anvandaApIds.has(a.id));
  // "Övrigt"-bucket för affärsmål utan målområde
  const utanOmrade = relevanta.filter((a) => !a.malomrade_id);
  const sektioner = omraden
    .map((o) => ({ omrade: o, apar: relevanta.filter((a) => a.malomrade_id === o.id) }))
    .filter((s) => s.apar.length > 0);

  if (sektioner.length === 0 && utanOmrade.length === 0) {
    return (
      <p className="font-serif text-sm italic text-muted-foreground">
        Inga verksamhetsmål registrerade mot målområden för perioden.
      </p>
    );
  }


  const renderAffarsmal = (ap: (typeof affars)[number]) => {
    const koppl = mal.filter((m) => m.affarsplansmal_id === ap.id);
    return (
      <div key={ap.id} className="mt-5">
        <h4 className="font-sans text-base font-semibold text-foreground">{ap.titel}</h4>
        {ap.beskrivning && (
          <p className="mt-0.5 font-serif text-sm text-muted-foreground">{rikTextTillPlain(ap.beskrivning)}</p>
        )}
        {koppl.length === 0 ? (
          <p className="mt-2 font-serif text-sm italic text-muted-foreground">
            Inga verksamhetsmål kopplade.
          </p>
        ) : (
          <div className="mt-4 space-y-6">
            {koppl.map((m) => {
              const u = uppfMap.get(m.id);
              const st = u?.status ?? "ingen";
              return (
                <div
                  key={m.id}
                  className={"break-inside-avoid border-l-4 py-1 pl-4 " + STRIPE[st as keyof typeof STRIPE]}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-sans font-semibold">
                        {m.titel}
                        {(m as { har_hallbarhet?: boolean }).har_hallbarhet && <HallbarhetStampel />}
                      </div>
                      <div className="mt-0.5 font-serif text-xs text-muted-foreground">
                        {enhetById.get(m.enhet_id)?.namn ?? "—"}
                        {m.agare ? ` · ${m.agare}` : ""}
                      </div>
                      {(() => {
                        const namn = ((m as { beror_malomrade_ids?: string[] | null }).beror_malomrade_ids ?? []).map((id) => malomraden.find((o) => o.id === id)?.titel).filter(Boolean);
                        return namn.length ? <div className="mt-0.5 font-sans text-xs italic text-muted-foreground">Berör även: {namn.join(", ")}</div> : null;
                      })()}
                    </div>
                    <TrafikljusBadge status={st as "gron" | "gul" | "rod" | "ingen"} />
                  </div>
                  {m.beskrivning && (
                    <RikTextVisning
                      text={m.beskrivning}
                      className="mt-2 font-serif text-sm text-foreground/80"
                    />
                  )}
                  <div className="mt-3">
                    <div className="font-sans text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Kommentar för perioden
                    </div>
                    {u?.kommentar ? (
                      <RikTextVisning
                        text={u.kommentar}
                        className="mt-1 font-serif text-sm text-foreground/90"
                      />
                    ) : (
                      <p className="mt-1 font-serif text-sm italic text-muted-foreground">
                        Ingen kommentar för perioden.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {sektioner.map(({ omrade, apar }) => (
        <div key={omrade.id} className="mt-8 first:mt-0">
          <h3 className="border-b-2 border-foreground pb-1 font-sans text-sm font-bold uppercase tracking-wider text-foreground">
            {omrade.titel}
          </h3>
          {omrade.beskrivning && (
            <Stycken className="mt-1 font-serif text-sm text-muted-foreground" text={omrade.beskrivning} />
          )}
          {[...apar].sort((a, b) => a.sortering - b.sortering).map(renderAffarsmal)}
        </div>
      ))}
      {utanOmrade.length > 0 && (
        <div className="mt-8">
          <h3 className="border-b border-border pb-1 font-sans text-lg font-bold uppercase tracking-wide text-muted-foreground">
            Övriga affärsmål
          </h3>
          {utanOmrade.map(renderAffarsmal)}
        </div>
      )}
    </>
  );
}

/* ── Slutlista över alla mål och status ─────────────────────────────────── */

function MalLista({
  mal,
  uppfMap,
  enhetById,
}: {
  mal: {
    id: string;
    titel: string;
    enhet_id: string;
    agare: string | null;
  }[];
  uppfMap: Map<string, { status: string }>;
  enhetById: Map<string, { namn: string }>;
}) {
  return (
    <section className="mt-12">
      <h2 className="mb-4 border-b-2 border-brand-red pb-2 font-sans text-2xl font-bold">
        Alla mål – status
      </h2>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr className="border-b border-border text-left">
              <th className="p-2 font-sans font-semibold">Mål</th>
              <th className="p-2 font-sans font-semibold">Enhet</th>
              <th className="p-2 font-sans font-semibold">Ägare</th>
              <th className="p-2 font-sans font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {mal.map((m) => (
              <tr key={m.id} className="border-t border-border align-top">
                <td className="p-2 font-sans font-medium">{m.titel}</td>
                <td className="p-2 text-muted-foreground">
                  {enhetById.get(m.enhet_id)?.namn ?? "—"}
                </td>
                <td className="p-2 text-muted-foreground">{m.agare ?? "—"}</td>
                <td className="p-2 font-semibold">
                  {statusText(uppfMap.get(m.id)?.status ?? "ingen")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ── Excel-export ──────────────────────────────────────────────────────── */


function byggExcel(args: {
  ar: number;
  period: Period;
  enhetLabel: string;
  mal: {
    id: string;
    titel: string;
    enhet_id: string;
    agare: string | null;
    affarsplansmal_id: string | null;
    beskrivning: string | null;
  }[];
  uppfMap: Map<string, { status: string; kommentar?: string | null }>;
  enhetById: Map<string, { namn: string }>;
  affars: { id: string; titel: string }[];
}): { blob: Blob; filnamn: string } {
  const { ar, period, enhetLabel, mal, uppfMap, enhetById, affars } = args;
  const apById = new Map(affars.map((a) => [a.id, a.titel]));
  const rows = mal.map((m) => {
    const u = uppfMap.get(m.id);
    const status = u?.status ?? "ingen";
    return {
      Mål: m.titel,
      Beskrivning: m.beskrivning ?? "",
      Enhet: enhetById.get(m.enhet_id)?.namn ?? "",
      Ägare: m.agare ?? "",
      Affärsmål: m.affarsplansmal_id ? apById.get(m.affarsplansmal_id) ?? "" : "",
      Trafikljus:
        status === "gron"
          ? "Grönt"
          : status === "gul"
            ? "Gult"
            : status === "rod"
              ? "Rött"
              : "Ej rapporterat",
      Kommentar: u?.kommentar ?? "",
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 40 },
    { wch: 50 },
    { wch: 22 },
    { wch: 20 },
    { wch: 30 },
    { wch: 14 },
    { wch: 60 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Verksamhetsmål");
  const info = periodInfo(period);
  const meta = XLSX.utils.aoa_to_sheet([
    ["Rapport", `${info.lang} ${ar}`],
    ["Enhet", enhetLabel],
    ["Genererad", new Date().toLocaleString("sv-SE")],
  ]);
  meta["!cols"] = [{ wch: 15 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, meta, "Info");
  const array = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([array], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return { blob, filnamn: `${rapportFilnamn(period, ar, enhetLabel)}.xlsx` };
}

function exportExcel(args: Parameters<typeof byggExcel>[0]) {
  const { blob, filnamn } = byggExcel(args);
  void sparaFil(blob, filnamn);
}

/* ── Executive Summary ─────────────────────────────────────────────────── */

function ExecutiveSummarySektion({
  mal,
  uppfMap,
  enhetById,
  hasEkonomikommentar,
}: {
  mal: { id: string; titel: string; enhet_id: string }[];
  uppfMap: Map<string, { status: string; kommentar?: string | null }>;
  enhetById: Map<string, { namn: string }>;
  hasEkonomikommentar: boolean;
}) {
  const exec = beraknaExecSummary(mal, uppfMap, enhetById, hasEkonomikommentar);
  return (
    <section className="mt-2 rounded-md border-2 border-brand-red/30 bg-brand-red/[0.03] p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="rounded bg-brand-red px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
          Executive Summary
        </div>
        <span className="text-xs text-muted-foreground">Läs endast detta för helhetsbilden</span>
      </div>

      {/* Tre nyckelsiffror */}
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <KpiRuta rubrik="Verksamhetsmål" varde={exec.paVagText} />
        <KpiRuta rubrik="Ekonomi" varde={exec.ekonomiText} />
        <KpiRuta rubrik="Risker" varde={exec.riskerText} />
      </div>

      {/* Tre kolumner: går bra / oroar / osäkra */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <ExecKolumn
          farg="text-status-green"
          titel="Detta går bra"
          ikon="↑"
          punkter={exec.garBra}
          tomtText="Inget grönmarkerat ännu"
        />
        <ExecKolumn
          farg="text-[color:oklch(0.55_0.15_85)]"
          titel="Osäkert läge"
          ikon="~"
          punkter={exec.osakra}
          tomtText="Inget gulmarkerat"
        />
        <ExecKolumn
          farg="text-brand-red"
          titel="Detta oroar oss"
          ikon="↓"
          punkter={exec.oroar}
          tomtText="Inget rödmarkerat"
        />
      </div>
    </section>
  );
}

function KpiRuta({ rubrik, varde }: { rubrik: string; varde: string }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{rubrik}</div>
      <div className="mt-1 font-sans text-base font-bold text-foreground">{varde}</div>
    </div>
  );
}

function ExecKolumn({
  farg,
  titel,
  ikon,
  punkter,
  tomtText,
}: {
  farg: string;
  titel: string;
  ikon: string;
  punkter: string[];
  tomtText: string;
}) {
  return (
    <div>
      <div className={"mb-1.5 flex items-center gap-1.5 font-sans text-sm font-bold " + farg}>
        <span>{ikon}</span>
        {titel}
      </div>
      {punkter.length > 0 ? (
        <ul className="space-y-1 font-serif text-sm text-foreground/90">
          {punkter.map((p, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="text-muted-foreground">•</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-serif text-sm italic text-muted-foreground">{tomtText}</p>
      )}
    </div>
  );
}

/* ── Heatmap: affärsmål × enheter ──────────────────────────────────────── */

function HeatmapSektion({
  mal,
  uppfMap,
  affars,
  orgs,
  scopeSet,
  enhetFilter,
}: {
  mal: { id: string; enhet_id: string; affarsplansmal_id: string | null }[];
  uppfMap: Map<string, { status: string }>;
  affars: { id: string; titel: string }[];
  orgs: { id: string; namn: string; parent_id: string | null; niva: number }[];
  scopeSet: Set<string> | null;
  enhetFilter: string;
}) {
  // Bestäm kolumn-enheter: direkta barn till scopens rot, minst nivå 2.
  const rootId = enhetFilter === "hela" ? null : enhetFilter;
  const kolumnEnheter = useMemo(() => {
    if (rootId) {
      return orgs
        .filter((o) => o.parent_id === rootId)
        .sort((a, b) => a.namn.localeCompare(b.namn));
    }
    // Hela organisationen: visa alla på nivå 2
    return orgs.filter((o) => o.niva === 2).sort((a, b) => a.namn.localeCompare(b.namn));
  }, [orgs, rootId]);

  if (kolumnEnheter.length === 0 || affars.length === 0) return null;

  const descendantsCache = new Map<string, Set<string>>();
  const descendants = (id: string) => {
    if (descendantsCache.has(id)) return descendantsCache.get(id)!;
    const set = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      set.add(cur);
      for (const o of orgs) if (o.parent_id === cur) stack.push(o.id);
    }
    descendantsCache.set(id, set);
    return set;
  };

  const cellFarg = (status: "rod" | "gul" | "gron" | "ingen") =>
    status === "rod"
      ? "bg-brand-red text-white"
      : status === "gul"
        ? "bg-[color:oklch(0.85_0.15_85)] text-[color:oklch(0.35_0.15_85)]"
        : status === "gron"
          ? "bg-status-green/25 text-status-green"
          : "bg-muted text-muted-foreground";

  return (
    <section className="mt-8">
      <h2 className="mb-3 font-sans text-lg font-bold">Statusöverblick</h2>
      <p className="mb-3 font-serif text-sm text-muted-foreground">
        Varje cell visar värsta status bland underliggande mål — enkel att skanna för var problemen ligger.
      </p>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="p-2 text-left font-sans font-semibold">Affärsmål</th>
              {kolumnEnheter.map((k) => (
                <th key={k.id} className="p-2 text-left font-sans font-semibold">
                  {k.namn}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {affars.map((ap) => {
              const rowMal = mal.filter((m) => m.affarsplansmal_id === ap.id);
              if (rowMal.length === 0) return null;
              return (
                <tr key={ap.id} className="border-t border-border">
                  <td className="max-w-[240px] p-2 font-sans font-medium">{ap.titel}</td>
                  {kolumnEnheter.map((k) => {
                    const kDesc = descendants(k.id);
                    const cellMal = rowMal.filter((m) => kDesc.has(m.enhet_id));
                    const st = varstaStatus(cellMal, uppfMap);
                    const antal = cellMal.length;
                    return (
                      <td key={k.id} className="p-1">
                        <div
                          className={
                            "flex h-8 items-center justify-center rounded font-sans font-semibold " +
                            cellFarg(st)
                          }
                          title={`${antal} mål`}
                        >
                          {antal > 0 ? antal : "—"}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-brand-red" /> Minst ett rött
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-[color:oklch(0.85_0.15_85)]" /> Minst ett gult
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-status-green/25" /> Alla gröna
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-muted" /> Ej rapporterat
        </span>
      </div>
    </section>
  );
}

/* ── Trendbadge (vs föregående period) ─────────────────────────────────── */

function TrendBadge({
  trend,
  forePeriod,
}: {
  trend: { deltaGron: number; deltaRod: number };
  forePeriod: Period | null;
}) {
  const netto = trend.deltaGron - trend.deltaRod;
  if (netto === 0 && trend.deltaGron === 0 && trend.deltaRod === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
        <Minus className="h-3 w-3" /> Oförändrat mot {forePeriod ? PERIOD_SHORT[forePeriod] : "föregående"}
      </span>
    );
  }
  const battre = netto > 0;
  const cls = battre
    ? "bg-status-green/10 text-status-green"
    : "bg-brand-red/10 text-brand-red";
  const Icon = battre ? TrendingUp : TrendingDown;
  const text = battre
    ? `+${trend.deltaGron} gröna${trend.deltaRod < 0 ? `, ${-trend.deltaRod} färre röda` : ""}`
    : `${trend.deltaRod > 0 ? `+${trend.deltaRod} röda` : ""}${trend.deltaGron < 0 ? `${trend.deltaRod > 0 ? ", " : ""}${trend.deltaGron} gröna` : ""}` ||
      "Försämrat";
  return (
    <span className={"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold " + cls}>
      <Icon className="h-3 w-3" />
      {text} vs {forePeriod ? PERIOD_SHORT[forePeriod] : "prev"}
    </span>
  );
}

/* ── Bilaga: fullständig måltabell ─────────────────────────────────────── */

function BilagaTabell({
  mal,
  uppfMap,
  enhetById,
  affars,
}: {
  mal: {
    id: string;
    titel: string;
    enhet_id: string;
    agare: string | null;
    affarsplansmal_id: string | null;
  }[];
  uppfMap: Map<string, { status: string }>;
  enhetById: Map<string, { namn: string }>;
  affars: { id: string; titel: string }[];
}) {
  const [open, setOpen] = useState(false);
  const apById = new Map(affars.map((a) => [a.id, a.titel]));
  const statusText = (s: string) =>
    s === "gron" ? "På väg" : s === "gul" ? "Osäkert" : s === "rod" ? "Riskerar" : "—";

  return (
    <section className="mt-10 border-t border-border pt-6">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left no-print"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-2">
          <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-sans text-lg font-bold">Bilaga: alla mål</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {mal.length}
          </span>
        </div>
        <span className="font-serif text-xs text-muted-foreground">
          {open ? "Dölj" : "Visa"}
        </span>
      </button>
      <div className={"mt-4 " + (open ? "" : "hidden print:block")}>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40">
              <tr className="border-b border-border text-left">
                <th className="p-2 font-sans font-semibold">Mål</th>
                <th className="p-2 font-sans font-semibold">Enhet</th>
                <th className="p-2 font-sans font-semibold">Affärsmål</th>
                <th className="p-2 font-sans font-semibold">Ägare</th>
                <th className="p-2 font-sans font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {mal.map((m) => (
                <tr key={m.id} className="border-t border-border align-top">
                  <td className="p-2 font-sans font-medium">{m.titel}</td>
                  <td className="p-2 text-muted-foreground">
                    {enhetById.get(m.enhet_id)?.namn ?? "—"}
                  </td>
                  <td className="p-2 text-muted-foreground">
                    {m.affarsplansmal_id ? apById.get(m.affarsplansmal_id) ?? "—" : "—"}
                  </td>
                  <td className="p-2 text-muted-foreground">{m.agare ?? "—"}</td>
                  <td className="p-2 font-semibold">
                    {statusText(uppfMap.get(m.id)?.status ?? "ingen")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}


function SammanfattningBlock({
  mal,
  uppfMap,
}: {
  mal: { id: string }[];
  uppfMap: Map<string, { status: string }>;
}) {
  const stats = { gron: 0, gul: 0, rod: 0, ingen: 0 } as Record<string, number>;
  for (const m of mal) stats[uppfMap.get(m.id)?.status ?? "ingen"]++;
  const total = mal.length;
  return (
    <section>
      <h2 className="mb-3 font-sans text-lg font-bold">Sammanfattning</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SumBox label="Totalt antal mål" value={total} />
        <SumBox label="På väg mot mål" value={stats.gron} color="text-status-green" />
        <SumBox
          label="Osäkert läge"
          value={stats.gul}
          color="text-[color:oklch(0.55_0.15_85)]"
        />
        <SumBox label="Riskerar" value={stats.rod} color="text-brand-red" />
      </div>
      {total > 0 && (
        <p className="mt-3 font-serif text-sm text-muted-foreground">
          {stats.gron} av {total} mål är på väg att uppnås.
        </p>
      )}
    </section>
  );
}

function MaluppfyllelseSektion({
  mal,
}: {
  mal: { avslutad_at: string | null; avslutad_utfall: AvslutadUtfall | null }[];
}) {
  const m = raknaMaluppfyllelse(mal);
  if (m.totalt === 0) return null;
  return (
    <section className="mt-8 border-t border-border pt-6">
      <div>
        <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Måluppfyllelse</div>
        <div className="font-sans text-3xl font-extrabold">
          {m.uppnadda} av {m.totalt} mål uppnådda
        </div>
        <div className="mt-1 font-sans text-lg font-bold text-brand-red">
          {m.procent} % måluppfyllelse
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <SumBox label="Uppnådda" value={m.uppnadda} color="text-status-green" />
          <SumBox label="Delvis uppnådda" value={m.delvis} />
          <SumBox label="Ej uppnådda" value={m.ejUppnadda} color="text-brand-red" />
          <SumBox label="Ej klarmarkerade" value={m.kvar} />
        </div>
        <p className="mt-3 font-serif text-sm text-muted-foreground">
          Siffran räknar mål som avslutats med utfallet Uppnått. Procenten räknas på samtliga mål i
          rapporten.
        </p>
      </div>
    </section>
  );
}

function SumBox({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="border-l-2 border-border pl-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={"mt-1 font-sans text-2xl font-bold " + (color ?? "")}>{value}</div>
    </div>
  );
}

/* ── Ekonomikommentar ──────────────────────────────────────────────────── */

function EkonomiSektion({
  enhetId,
  period,
  ar,
  initial,
}: {
  enhetId: string;
  period: Period;
  ar: number;
  initial: string;
}) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const canEdit = perm.canManageEnhet(enhetId);

  if (!editing && value !== initial) setValue(initial);

  const save = async () => {
    setBusy(true);
    const { error } = await supabase
      .from("ekonomikommentar")
      .upsert(
        { enhet_id: enhetId, period, ar, kommentar: value || null },
        { onConflict: "enhet_id,period,ar" },
      );
    setBusy(false);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Ekonomikommentar sparad");
    setEditing(false);
    qc.invalidateQueries({ queryKey: ["ekon"] });
  };

  return (
    <section className="mt-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-sans text-lg font-bold">Ekonomikommentar</h2>
        {canEdit && !editing && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing(true)}
            className="no-print"
          >
            {initial ? "Redigera" : "Skriv kommentar"}
          </Button>
        )}
      </div>
      <Card className="border-border/70">
        <CardContent className="p-4">
          {editing ? (
            <div className="space-y-2 no-print">
              <textarea
                className="w-full min-h-[140px] rounded-md border border-input bg-background px-3 py-2 font-serif text-sm"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Beskriv ekonomiskt utfall, avvikelser mot budget, prognos och åtgärder…"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setValue(initial);
                    setEditing(false);
                  }}
                >
                  Avbryt
                </Button>
                <Button size="sm" onClick={save} disabled={busy}>
                  {busy ? "Sparar…" : "Spara"}
                </Button>
              </div>
            </div>
          ) : value ? (
            <RikTextVisning text={value} className="font-serif text-sm text-foreground/90" />
          ) : (
            <p className="font-serif text-sm italic text-muted-foreground">
              Ingen ekonomikommentar för perioden.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

/* ── Arkiv ─────────────────────────────────────────────────────────────── */

function SparaMeny({
  onWord,
  onPdf,
}: {
  onWord: () => void | Promise<void>;
  onPdf: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="mr-1.5 h-4 w-4" /> Spara
          <ChevronDown className="ml-1 h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onWord()}>
          <FileType className="mr-2 h-4 w-4" /> Word (.docx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPdf()}>
          <FileText className="mr-2 h-4 w-4" /> PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ArkiveraKnapp({
  period,
  ar,
  enhetFilter,
  enhetLabel,
  byggWord,
}: {
  period: Period;
  ar: number;
  enhetFilter: string;
  enhetLabel: string;
  byggWord: () => Promise<{ blob: Blob; filnamn: string }>;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const info = periodInfo(period);

  const arkiveraWord = async () => {
    setBusy(true);
    try {
      const { blob, filnamn } = await byggWord();
      await sparaIArkivet({
        blob,
        filnamn,
        ar,
        period,
        enhetId: enhetFilter === "hela" ? null : enhetFilter,
        enhetLabel,
        titel: `${info.lang} ${ar} – ${enhetLabel}`,
        format: "word",
      });
      toast.success("Word-rapport sparad i arkivet");
      qc.invalidateQueries({ queryKey: ["rapport_arkiv"] });
    } catch (e) {
      toast.error("Kunde inte spara i arkivet", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          <Archive className="mr-1.5 h-4 w-4" />
          {busy ? "Arkiverar…" : "Arkivera"}
          <ChevronDown className="ml-1 h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={arkiveraWord}>
          <FileType className="mr-2 h-4 w-4" /> Word (.docx)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            toast.info("PDF-arkivering är på gång", {
              description: "Använd Word-format tills vidare, eller 'Spara → PDF' för lokal fil.",
            })
          }
        >
          <FileText className="mr-2 h-4 w-4" /> PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


function ArkivLista() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const arkiv = useQuery({ queryKey: ["rapport_arkiv"], queryFn: hamtaArkiv });
  const [expandedAr, setExpandedAr] = useState<Set<number>>(new Set());

  const rows = arkiv.data ?? [];

  // Gruppera per år → period
  const grupperat = useMemo(() => {
    const perAr = new Map<number, Map<string, ArkivRad[]>>();
    for (const r of rows) {
      if (!perAr.has(r.ar)) perAr.set(r.ar, new Map());
      const perPeriod = perAr.get(r.ar)!;
      if (!perPeriod.has(r.period)) perPeriod.set(r.period, []);
      perPeriod.get(r.period)!.push(r);
    }
    return perAr;
  }, [rows]);

  const arSorterade = Array.from(grupperat.keys()).sort((a, b) => b - a);

  // Utvidga senaste året per default
  if (expandedAr.size === 0 && arSorterade.length > 0) {
    // sätt utan att trigga re-render loop
    const first = arSorterade[0];
    if (!expandedAr.has(first)) {
      setTimeout(() => setExpandedAr(new Set([first])), 0);
    }
  }

  const toggleAr = (a: number) => {
    const n = new Set(expandedAr);
    if (n.has(a)) n.delete(a);
    else n.add(a);
    setExpandedAr(n);
  };

  const laddaNer = async (r: ArkivRad) => {
    try {
      await laddaNerArkiverad(r);
    } catch (e) {
      toast.error("Kunde inte ladda ner", {
        description: e instanceof Error ? e.message : "",
      });
    }
  };

  const radera = async (r: ArkivRad) => {
    if (!confirm(`Radera "${r.titel}" ur arkivet?`)) return;
    try {
      await raderaArkiverad(r);
      toast.success("Rapport raderad");
      qc.invalidateQueries({ queryKey: ["rapport_arkiv"] });
    } catch (e) {
      toast.error("Kunde inte radera", {
        description: e instanceof Error ? e.message : "",
      });
    }
  };

  return (
    <Card className="mt-6 border-border/70">
      <CardContent className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Archive className="h-5 w-5 text-brand-red" />
          <h2 className="font-sans text-lg font-bold">Rapportarkiv</h2>
          {rows.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              {rows.length}
            </span>
          )}
        </div>

        {arkiv.isLoading && (
          <p className="font-serif text-sm text-muted-foreground">Laddar…</p>
        )}

        {!arkiv.isLoading && rows.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Inga rapporter arkiverade ännu. Skapa en rapport och klicka på "Arkivera"
            för att spara ner den här.
          </p>
        )}

        <div className="space-y-3">
          {arSorterade.map((a) => {
            const perPeriod = grupperat.get(a)!;
            const perioder = RAPPORT_PERIODER.filter((p) => perPeriod.has(p.value));
            const antal = Array.from(perPeriod.values()).reduce(
              (n, arr) => n + arr.length,
              0,
            );
            const isOpen = expandedAr.has(a);
            return (
              <div key={a} className="rounded-md border border-border">
                <button
                  type="button"
                  onClick={() => toggleAr(a)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-muted/50"
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <span className="font-sans text-base font-semibold">{a}</span>
                    <span className="font-serif text-xs text-muted-foreground">
                      {antal} rapport{antal !== 1 ? "er" : ""}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border p-3 space-y-3">
                    {perioder.map((p) => {
                      const list = perPeriod.get(p.value)!;
                      return (
                        <div key={p.value}>
                          <div className="mb-1.5 flex items-center gap-2 px-1">
                            <span className="font-sans text-sm font-semibold">
                              {p.lang}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ({list.length})
                            </span>
                          </div>
                          <ul className="divide-y divide-border rounded-md border border-border/70">
                            {list.map((r) => {
                              const kanRadera =
                                perm.isAdmin ||
                                (perm.userId != null && r.skapad_av === perm.userId);
                              return (
                                <li
                                  key={r.id}
                                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                        {r.format}
                                      </span>
                                      <span className="truncate font-sans text-sm">
                                        {r.enhet_label}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 font-serif text-xs text-muted-foreground">
                                      {new Date(r.created_at).toLocaleString("sv-SE", {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                      {r.skapad_av_namn ? ` · ${r.skapad_av_namn}` : ""}
                                      {r.file_size
                                        ? ` · ${Math.round(r.file_size / 1024)} kB`
                                        : ""}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => laddaNer(r)}
                                    >
                                      <Download className="mr-1.5 h-4 w-4" /> Ladda ner
                                    </Button>
                                    {kanRadera && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => radera(r)}
                                        title="Radera från arkivet"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

