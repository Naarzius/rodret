import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";
import { fetchProfiler } from "@/lib/data";
import {
  fetchKontrollmomentEtt,
  fetchRisk,
  fetchPlan,
  fetchUtforanden,
  fetchAtgarder,
  fetchBilagor,
  fetchAnteckning,
  sparaAnteckning,
  sparaUtforande,
  kmGenomforandeStatus,
  KM_GENOMFORANDE_LABEL,
  FREKVENS_LABEL,
  FREKVENS_BESKRIVNING,
  KM_STATUS_LABEL,
  ATGARD_STATUS_LABEL,
  BEDOMNING_LABEL,
  BEDOMNING_STIL,
  BEDOMNING_PRICK,
  KOMMENTARSMALL_STANDARD,
  perioderFor,
  skapaAtgard,
  ATGARD_PRIORITET_LABEL,
  type AtgardPrioritet,

  type IkPeriod,
  RISK_NIVA_FARG,
  rikstniva,
  type Bedomning,
  type Kontrollmoment,
  type Kontrollutforande,
  type Risk,
  type KontrollBilaga,
  type KontrollmomentFrekvens,
  type KontrollmomentStatus,
} from "@/lib/internkontroll";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ShieldCheck,
  Paperclip,
  Upload,
  Download,
  Trash2,
  FileText,
  History,
  Settings2,
  ListChecks,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  StickyNote,
  Save,
  ChevronLeft,
  Repeat,
  CalendarClock,
  User,
  ClipboardCheck,
  ChevronDown,
  Check,
  ArrowRight,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/intern-kontroll/kontroll/$kmId")({
  head: () => ({ meta: [
    { title: "Kontrollens uppföljning | Rodret Organisationen" },
    { name: "description", content: "Dokumentera kontrollutförande och följ avvikelser i Rodret." },
    { property: "og:title", content: "Kontrollens uppföljning | Rodret Organisationen" },
    { property: "og:description", content: "Dokumentera kontrollutförande och följ avvikelser i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { redigera?: boolean } =>
    search['redigera'] === true || search['redigera'] === "true" ? { redigera: true } : {},
  component: KontrollDetalj,
});

/* ── Perioder ───────────────────────────────────────────────────────────── */

type Period = IkPeriod;

function bedomningAv(u: Kontrollutforande | undefined): Bedomning | null {
  if (!u) return null;
  const b = (u.bedomning ?? (u.avvikelse ? "avvikelse" : "godkand")) as Bedomning;
  return BEDOMNING_LABEL[b] ? b : "godkand";
}

/* ── Sida ───────────────────────────────────────────────────────────────── */

function KontrollDetalj() {
  const perm = usePermissions();
  const { kmId } = Route.useParams();
  const { redigera } = Route.useSearch();
  const qc = useQueryClient();
  const [ar, setAr] = useValtAr();

  const kmQ = useQuery({ queryKey: ["ik-km", kmId], queryFn: () => fetchKontrollmomentEtt(kmId) });
  const km = kmQ.data ?? null;

  const riskQ = useQuery({
    queryKey: ["ik-risk", km?.risk_id],
    queryFn: () => fetchRisk(km!.risk_id),
    enabled: !!km?.risk_id,
  });
  const risk = riskQ.data ?? null;

  const planQ = useQuery({
    queryKey: ["ik-plan", risk?.plan_id],
    queryFn: () => fetchPlan(risk!.plan_id),
    enabled: !!risk?.plan_id,
  });
  const matcharEnhetsvy = useEnhetsvy(planQ.data?.enhet_id, "/intern-kontroll/kontrollmoment");

  const utfQ = useQuery({
    queryKey: ["ik-utf", kmId],
    queryFn: () => fetchUtforanden(kmId),
  });
  const utforanden = utfQ.data ?? [];

  const atgQ = useQuery({
    queryKey: ["ik-atg", km?.risk_id],
    queryFn: () => fetchAtgarder(km!.risk_id),
    enabled: !!km?.risk_id,
  });

  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const namnFor = (id: string | null | undefined) => {
    if (!id) return null;
    const p = (profiler.data ?? []).find((x) => x.id === id);
    return p?.namn || p?.epost || null;
  };

  const perioder = useMemo(
    () => (km ? perioderFor(km.frekvens, ar) : []),
    [km?.frekvens, ar],
  );

  const utfPerPeriod = useMemo(() => {
    const m = new Map<string, Kontrollutforande>();
    for (const u of utforanden) {
      const nyckel = u.period ?? u.utford_datum.slice(0, 4);
      if (!m.has(nyckel)) m.set(nyckel, u);
    }
    return m;
  }, [utforanden]);

  const [valdPeriod, setValdPeriod] = useState<string | null>(null);
  useEffect(() => {
    if (!km || perioder.length === 0) return;
    if (valdPeriod && perioder.some((p) => p.nyckel === valdPeriod)) return;
    const nuMan = new Date().getMonth() + 1;
    const nuvarande =
      perioder.find((p) => p.nyckel === `${ar}-${String(nuMan).padStart(2, "0")}`) ??
      perioder.find((p) => p.nyckel === `${ar}-Q${Math.ceil(nuMan / 3)}`) ??
      perioder.find((p) => p.nyckel === `${ar}-H${nuMan <= 6 ? 1 : 2}`) ??
      perioder[0];
    setValdPeriod(nuvarande.nyckel);
  }, [km?.id, perioder.map((p) => p.nyckel).join(","), ar]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["ik-utf", kmId] });
    qc.invalidateQueries({ queryKey: ["ik-km", kmId] });
  };

  if (perm.loading || kmQ.isLoading || (km && !matcharEnhetsvy)) {
    return <div className="p-8 text-sm text-muted-foreground">Laddar kontrollmoment…</div>;
  }
  if (!km) {
    return (
      <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        Kontrollmomentet hittades inte.{" "}
        <Link to="/intern-kontroll/kontrollmoment" className="text-brand-red underline">
          Tillbaka till kontrollmoment
        </Link>
      </div>
    );
  }

  const aktivPeriod =
    (valdPeriod ? perioder.find((p) => p.nyckel === valdPeriod) : undefined) ?? perioder[0] ?? null;
  const farArbetaMedKontrollen = perm.kanInternkontroll(planQ.data?.enhet_id);

  const senaste = utforanden[0] ?? null;
  const status = kmGenomforandeStatus(km, senaste?.utford_datum ?? null);
  const niva = risk ? rikstniva(risk.sannolikhet, risk.konsekvens) : null;
  const iAr = utforanden.filter((u) => u.utford_datum.startsWith(String(ar)));
  const avvikelserIAr = iAr.filter((u) => u.avvikelse).length;

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Sticky arbetsyta-header */}
      <div className="sticky top-0 z-20 border-b border-brand-red/15 bg-gradient-to-br from-card via-card to-brand-cream/60 backdrop-blur">
        <div className="px-6 py-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Link
                  to="/intern-kontroll/kontrollmoment"
                  className="inline-flex items-center gap-1 font-semibold hover:text-foreground"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Kontrollmoment
                </Link>
                <ChevronRight className="h-3 w-3 opacity-50" />
                <ShieldCheck className="h-3.5 w-3.5 text-brand-red" />
                Kontrollkort
                {risk && (
                  <>
                    <ChevronRight className="h-3 w-3 opacity-50" />
                    <Link
                      to="/intern-kontroll/risk/$riskId"
                      params={{ riskId: risk.id }}
                      className="truncate hover:underline"
                    >
                      {risk.titel}
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="font-sans text-2xl font-extrabold tracking-tight md:text-3xl">
                  {km.namn}
                </h1>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em]",
                    status === "forfallen"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : status === "snart"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : status === "klar"
                          ? "border-green-200 bg-green-50 text-green-800"
                          : status === "planerad"
                            ? "border-sky-200 bg-sky-50 text-sky-900"
                            : "border-border bg-muted text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      status === "forfallen"
                        ? "bg-red-600"
                        : status === "snart"
                          ? "bg-amber-500"
                          : status === "klar"
                            ? "bg-green-600"
                            : status === "planerad"
                              ? "bg-sky-600"
                              : "bg-muted-foreground",
                    )}
                  />
                  {KM_GENOMFORANDE_LABEL[status]}
                </span>
                {niva && risk && (
                  <span
                    className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white shadow-sm"
                    style={{ background: RISK_NIVA_FARG[niva] }}
                  >
                    Risknivå {(risk.sannolikhet ?? 0) * (risk.konsekvens ?? 0)}
                  </span>
                )}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:max-w-3xl">
                {[
                  { k: "Frekvens", v: FREKVENS_LABEL[km.frekvens], Icon: Repeat },
                  ...(km.nasta_deadline
                    ? [{ k: "Senast", v: km.nasta_deadline, Icon: CalendarClock }]
                    : []),
                  { k: "Ansvarig", v: namnFor(km.ansvarig) ?? "—", Icon: User },
                  {
                    k: `Genomfört ${ar}`,
                    v: `${iAr.length} st · ${avvikelserIAr} avvikelser`,
                    Icon: ClipboardCheck,
                  },
                ].map(({ k, v, Icon }) => (
                  <div
                    key={k}
                    className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border/70 bg-card/80 px-3 py-2 shadow-sm"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-red/10 text-brand-red">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        {k}
                      </dt>
                      <dd className="truncate font-sans text-sm font-semibold text-foreground">
                        {v}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
            {farArbetaMedKontrollen && <PlaneraDialog km={km} onDone={refresh} startOpen={redigera === true} />}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1000px] space-y-4 p-6">

        {/* Steg 1 */}
        <StegKort
          nr={1}
          titel="Välj period"
          beskrivning={
            perioder.length === 1
              ? `Kontrollen görs ${FREKVENS_LABEL[km.frekvens].toLowerCase()} — perioden är redan vald. Gå vidare till steg 2.`
              : "Klicka på den period du ska dokumentera. Den markerade raden är den du fyller i under steg 2."
          }
          status={aktivPeriod ? aktivPeriod.etikett : undefined}
          defaultOpen={false}
          extra={
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" onClick={() => setAr(ar - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="w-12 text-center font-sans text-sm font-bold">{ar}</span>
              <Button size="icon" variant="ghost" onClick={() => setAr(ar + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          }
        >
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Period</th>
                  <th className="px-3 py-2 text-left font-semibold">Bedömning</th>
                  <th className="px-3 py-2 text-left font-semibold">Genomförd</th>
                </tr>
              </thead>
              <tbody>
                {perioder.map((p) => {
                  const u = utfPerPeriod.get(p.nyckel);
                  const b = bedomningAv(u);
                  const vald = p.nyckel === valdPeriod;
                  return (
                    <tr
                      key={p.nyckel}
                      onClick={() => setValdPeriod(p.nyckel)}
                      className={cn(
                        "cursor-pointer border-t border-border transition-colors",
                        vald
                          ? "bg-brand-red/10 ring-1 ring-inset ring-brand-red/40"
                          : "hover:bg-muted/50",
                      )}
                    >
                      <td className="px-3 py-2 font-semibold">
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border",
                              vald ? "border-brand-red" : "border-muted-foreground/40",
                            )}
                          >
                            {vald && <span className="h-1.5 w-1.5 rounded-full bg-brand-red" />}
                          </span>
                          {p.etikett}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {b ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ background: BEDOMNING_PRICK[b] }}
                            />
                            {BEDOMNING_LABEL[b]}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {u ? u.utford_datum : "Ej dokumenterad"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-md border border-border p-2">
              <div className="font-sans text-lg font-bold">{iAr.length}</div>
              Genomförda {ar}
            </div>
            <div className="rounded-md border border-border p-2">
              <div className="font-sans text-lg font-bold">{avvikelserIAr}</div>
              Avvikelser {ar}
            </div>
            <div className="rounded-md border border-border p-2">
              <div className="font-sans text-lg font-bold">{perioder.length - iAr.length}</div>
              Kvar {ar}
            </div>
          </div>
        </StegKort>

        {/* Steg 2–4 */}
        {aktivPeriod && farArbetaMedKontrollen && (
          <DokumentationsForm
            key={aktivPeriod.nyckel}
            km={km}
            risk={risk}
            period={aktivPeriod}
            befintlig={utfPerPeriod.get(aktivPeriod.nyckel) ?? null}
            onDone={refresh}
          />
        )}
        {!farArbetaMedKontrollen && (
          <p role="status" className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">
            Du har läsbehörighet för kontrollen. För att dokumentera den behöver du enhetens behörighet för internkontroll, även om du är vald som kontrollansvarig. Enhetschefen tilldelar behörigheten i Mitt team.
          </p>
        )}

        {/* Referensmaterial – längst ned, hopfällt */}
        <details className="group rounded-xl border border-border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
            <span className="flex items-center gap-3">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="font-sans text-sm font-bold">
                Bakgrund, historik och åtgärder
              </span>
              <span className="text-xs text-muted-foreground">
                Behövs inte för att göra kontrollen — öppna vid behov
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" />
          </summary>
          <div className="border-t border-border p-4">
            <Tabs defaultValue="underlag">
              <TabsList className="grid h-auto w-full grid-cols-4 gap-1 rounded-lg border border-border bg-muted/60 p-1">
                {[
                  { v: "underlag", label: "Om kontrollen", Icon: FileText },
                  { v: "historik", label: "Historik", Icon: History },
                  { v: "atgarder", label: "Åtgärder", Icon: ListChecks },
                  { v: "egna", label: "Egna anteckningar", Icon: StickyNote },
                ].map(({ v, label, Icon }) => (
                  <TabsTrigger
                    key={v}
                    value={v}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-md border border-transparent px-2 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground data-[state=active]:border-brand-red/30 data-[state=active]:bg-card data-[state=active]:text-brand-red data-[state=active]:shadow-sm"
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="underlag" className="space-y-3 pt-3 text-sm">
                <Falt titel="Beskrivning" text={km.beskrivning} />
                <Falt titel="Metod / instruktion" text={km.metod ?? null} />
                <Falt titel="Urval" text={km.urvalsbeskrivning ?? null} />
                <Falt titel="Källa / underlag" text={km.kalla ?? null} />
                {risk && (
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <div className="text-xs font-semibold uppercase text-muted-foreground">
                      Kopplad risk
                    </div>
                    <div className="mt-1 font-semibold">{risk.titel}</div>
                    {risk.riskomrade && (
                      <div className="text-xs text-muted-foreground">
                        {risk.riskomrade}
                        {risk.delomrade ? ` · ${risk.delomrade}` : ""}
                      </div>
                    )}
                    {planQ.data && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        Plan: {planQ.data.titel}
                      </div>
                    )}
                    <Link
                      to="/intern-kontroll/risk/$riskId"
                      params={{ riskId: risk.id }}
                      className="mt-2 inline-flex items-center gap-1 text-xs text-brand-red hover:underline"
                    >
                      Öppna risken <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="historik" className="pt-3">
                {utforanden.length === 0 ? (
                  <Tomt text="Inga genomförda kontroller ännu." />
                ) : (
                  <ul className="space-y-2">
                    {utforanden.map((u) => {
                      const b = bedomningAv(u)!;
                      return (
                        <li key={u.id} className="rounded-md border border-border p-2.5 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              {u.period ?? u.utford_datum.slice(0, 4)}
                            </span>
                            <span
                              className={cn(
                                "rounded border px-1.5 py-0.5 text-xs font-semibold",
                                BEDOMNING_STIL[b],
                              )}
                            >
                              {BEDOMNING_LABEL[b]}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {u.utford_datum}
                            {u.utford_av_namn ? ` · ${u.utford_av_namn}` : ""}
                            {u.urval ? ` · Urval: ${u.urval}` : ""}
                          </div>
                          {u.kommentar && (
                            <RikTextVisning text={u.kommentar} className="mt-1 text-xs" />
                          )}
                          {u.avvikelsebeskrivning && (
                            <p className="mt-1 whitespace-pre-wrap text-xs text-red-700">
                              Avvikelse: {u.avvikelsebeskrivning}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="atgarder" className="pt-3">
                {(atgQ.data ?? []).length === 0 ? (
                  <Tomt text="Inga åtgärder kopplade till risken." />
                ) : (
                  <ul className="space-y-2">
                    {(atgQ.data ?? []).map((a) => (
                      <li
                        key={a.id}
                        className={`rounded-md border p-2.5 text-sm ${
                          a.kontrollmoment_id === km.id
                            ? "border-brand-red/40 bg-brand-red/5"
                            : "border-border"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{a.namn}</span>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                            {ATGARD_STATUS_LABEL[a.status]}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {a.kontrollmoment_id === km.id
                            ? "Denna kontroll"
                            : a.kontrollmoment_id
                              ? "Annan kontroll"
                              : "Hela risken"}
                          {" · "}
                          {a.ursprung === "avvikelse" ? "Avvikelse" : "Riskåtgärd"}
                          {" · Prio "}
                          {ATGARD_PRIORITET_LABEL[a.prioritet] ?? "Normal"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {a.deadline ? `Klar senast ${a.deadline}` : "Ingen deadline"}
                          {a.ansvarig ? ` · ${namnFor(a.ansvarig) ?? ""}` : ""}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {risk && (
                  <Link
                    to="/intern-kontroll/risk/$riskId"
                    params={{ riskId: risk.id }}
                    className="mt-2 inline-flex items-center gap-1 text-xs text-brand-red hover:underline"
                  >
                    <ListChecks className="h-3 w-3" /> Hantera åtgärder på risken
                  </Link>
                )}
              </TabsContent>

              <TabsContent value="egna" className="pt-3">
                <EgnaAnteckningar kmId={km.id} />
              </TabsContent>
            </Tabs>
          </div>
        </details>
      </div>
    </div>
  );
}

/* ── Stegkort ───────────────────────────────────────────────────────────── */

function StegKort({
  nr,
  titel,
  beskrivning,
  status,
  extra,
  defaultOpen = false,
  klar = false,
  children,
}: {
  nr: number;
  titel: string;
  beskrivning: string;
  status?: string | undefined;
  extra?: React.ReactNode;
  defaultOpen?: boolean;
  klar?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section
      className={cn(
        "group overflow-hidden rounded-xl border bg-card transition-all duration-200",
        open
          ? "border-brand-red/30 shadow-sm"
          : "border-border hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md",
      )}
    >
      <div className="flex items-start gap-4 px-5 py-4">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-4 text-left"
        >
          <span
            className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-transform duration-200 group-hover:scale-110",
              klar ? "bg-emerald-600 text-white" : "bg-brand-red text-white",
            )}
          >
            {klar ? <CheckCircle2 className="h-4 w-4" /> : nr}
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-sans text-base font-bold">
                Steg {nr} — {titel}
              </span>
              {status && (
                <span className="rounded-full border border-brand-red/30 bg-brand-red/5 px-2 py-0.5 text-xs font-semibold text-brand-red">
                  {status}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{beskrivning}</span>
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          {extra}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Fäll ihop" : "Fäll ut"}
            className="cursor-pointer rounded-md p-2 text-muted-foreground hover:bg-muted"
          >
            <ChevronRight className={cn("h-4 w-4 transition-transform", open && "rotate-90")} />
          </button>
        </div>
      </div>
      {open && <div className="border-t border-border p-5">{children}</div>}
    </section>
  );
}


function Falt({ titel, text }: { titel: string; text: string | null }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase text-muted-foreground">{titel}</div>
      {text ? (
        <RikTextVisning text={text} className="mt-0.5" />
      ) : (
        <p className="mt-0.5 text-muted-foreground">—</p>
      )}
    </div>
  );
}

function Tomt({ text }: { text: string }) {
  return (
    <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
      {text}
    </div>
  );
}

/** Sökbar väljare för vem som genomfört kontrollen – personer i Rödret, med fritext som reserv. */
function GenomfordAvValjare({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [sok, setSok] = useState("");
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const traffar = useMemo(() => {
    const q = sok.trim().toLowerCase();
    return (profiler.data ?? []).filter(
      (p) =>
        !q ||
        (p.namn ?? "").toLowerCase().includes(q) ||
        (p.epost ?? "").toLowerCase().includes(q),
    );
  }, [profiler.data, sok]);

  const valj = (namn: string) => {
    onChange(namn);
    setOpen(false);
    setSok("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || "Välj person…"}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] p-0">
        <div className="border-b p-2">
          <Input
            autoFocus
            value={sok}
            onChange={(e) => setSok(e.target.value)}
            placeholder="Sök namn eller e-post…"
            className="h-8"
          />
        </div>
        <div className="max-h-64 overflow-y-auto py-1">
          {profiler.isLoading && (
            <p className="px-3 py-2 text-sm text-muted-foreground">Laddar personer…</p>
          )}
          {!profiler.isLoading && traffar.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted-foreground">Ingen person matchar.</p>
          )}
          {traffar.map((p) => {
            const namn = p.namn || p.epost || "Namnlös";
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => valj(namn)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{namn}</span>
                  {p.namn && p.epost && (
                    <span className="block truncate text-xs text-muted-foreground">{p.epost}</span>
                  )}
                </span>
                {value === namn && <Check className="h-4 w-4 text-brand-teal" />}
              </button>
            );
          })}
          {sok.trim() && !traffar.some((p) => (p.namn || p.epost) === sok.trim()) && (
            <button
              type="button"
              onClick={() => valj(sok.trim())}
              className="flex w-full items-center gap-2 border-t px-3 py-2 text-left text-sm hover:bg-accent"
            >
              Använd &quot;{sok.trim()}&quot; (person utanför Rödret)
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ── Dokumentationsformulär ─────────────────────────────────────────────── */

function DokumentationsForm({
  km,
  risk,
  period,
  befintlig,
  onDone,
}: {
  km: Kontrollmoment;
  risk: Risk | null;
  period: Period;
  befintlig: Kontrollutforande | null;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [datum, setDatum] = useState(
    befintlig?.utford_datum ?? new Date().toISOString().slice(0, 10),
  );
  const [genomfordAv, setGenomfordAv] = useState(
    befintlig?.utford_av_namn ??
      ((user?.user_metadata as { full_name?: string } | undefined)?.full_name ||
        user?.email ||
        ""),
  );
  const [urval, setUrval] = useState(befintlig?.urval ?? km.urvalsbeskrivning ?? "");
  const [bedomning, setBedomning] = useState<Bedomning>(
    (bedomningAv(befintlig ?? undefined) ?? "godkand") as Bedomning,
  );
  const [kommentar, setKommentar] = useState(
    befintlig?.kommentar ?? km.kommentarsmall ?? KOMMENTARSMALL_STANDARD,
  );
  const [avvBeskrivning, setAvvBeskrivning] = useState(befintlig?.avvikelsebeskrivning ?? "");
  const [klar, setKlar] = useState(befintlig?.klar ?? false);
  const [sparar, setSparar] = useState(false);
  const [atgardOppen, setAtgardOppen] = useState(false);
  const [inskickat, setInskickat] = useState(false);
  const [sparatUtforandeId, setSparatUtforandeId] = useState<string | null>(befintlig?.id ?? null);

  const spara = async () => {
    if (!datum) return toast.error("Ange datum");
    if (bedomning === "avvikelse" && !avvBeskrivning.trim())
      return toast.error("Beskriv avvikelsen så att den kan följas upp");
    setSparar(true);
    try {
      const id = await sparaUtforande({
        km,
        utforande_id: befintlig?.id ?? null,
        utford_datum: datum,
        period: period.nyckel,
        bedomning,
        urval: urval.trim() || null,
        kommentar: kommentar.trim() || null,
        avvikelsebeskrivning: avvBeskrivning.trim() || null,
        klar,
        utford_av_namn: genomfordAv.trim() || null,
      });
      setSparatUtforandeId(id);
      if (klar) setInskickat(true);
      else toast.success("Utkast sparat");
      qc.invalidateQueries({ queryKey: ["ik-km-alla"] });
      qc.invalidateQueries({ queryKey: ["ik-utf-alla"] });
      onDone();
      if (!klar && bedomning === "avvikelse" && risk) setAtgardOppen(true);

    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <>
      <StegKort
        nr={2}
        titel="Dokumentera kontrollen"
        beskrivning="Fyll i när kontrollen gjordes, vad du granskade, vad resultatet blev och dina slutsatser."
        status={period.etikett}
      >
        <div className="space-y-6">

        <Steg nr="a" titel="När och av vem gjordes kontrollen?">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Datum för kontrollen *</Label>
              <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Genomförd av</Label>
              <GenomfordAvValjare value={genomfordAv} onChange={setGenomfordAv} />
            </div>
          </div>
        </Steg>

        <Steg nr="b" titel="Vad granskade du?">
          <div className="space-y-1">
            <Label>Urval</Label>
            <Input
              value={urval}
              onChange={(e) => setUrval(e.target.value)}
              placeholder="t.ex. 10 slumpvis valda avtal av 132"
            />
            <p className="text-xs text-muted-foreground">
              Beskriv vilket underlag du tittat på och hur mycket.
            </p>
          </div>
        </Steg>

        <Steg nr="c" titel="Vad blev resultatet?">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(BEDOMNING_LABEL) as Bedomning[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBedomning(b)}
                className={cn(
                  "rounded-md border px-2 py-2.5 text-xs font-semibold transition-colors",
                  bedomning === b
                    ? cn(BEDOMNING_STIL[b], "ring-2 ring-brand-red/40")
                    : "border-border bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                {BEDOMNING_LABEL[b]}
              </button>
            ))}
          </div>
          {bedomning === "avvikelse" && (
            <div className="mt-3 space-y-1 rounded-md border border-red-200 bg-red-50 p-3">
              <Label className="text-red-800">Beskriv avvikelsen *</Label>
              <RichText
                rows={3}
                value={avvBeskrivning}
                onChange={(e) => setAvvBeskrivning(e.target.value)}
                placeholder="Vad avvek, hur allvarligt är det och vad behöver göras?"
              />
              <p className="text-xs text-red-800/80">
                När du sparar föreslår vi att du skapar en åtgärd kopplad till risken.
              </p>
            </div>
          )}
        </Steg>

        <Steg nr="d" titel="Skriv dina iakttagelser och slutsats">
          <div className="space-y-1">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setKommentar(km.kommentarsmall ?? KOMMENTARSMALL_STANDARD)}
                className="text-xs text-brand-red hover:underline"
              >
                Infoga mall
              </button>
            </div>
            <RichText rows={8} value={kommentar} onChange={(e) => setKommentar(e.target.value)} />
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Paperclip className="h-3.5 w-3.5" />
              Har du listor, skärmbilder eller protokoll som styrker kontrollen? Ladda upp dem i
              steg 3 nedan.
            </p>
          </div>
        </Steg>
        </div>
      </StegKort>


      <StegKort
        nr={3}
        titel="Bifoga underlag"
        beskrivning="Ladda upp filerna som styrker kontrollen — listor, skärmbilder, protokoll eller signerade underlag. De sparas på kontrollen och följer med i rapporter och revision. Har du inga filer kan du hoppa vidare till steg 4."
        defaultOpen={false}
      >
        <BilagorFlik kmId={km.id} />
      </StegKort>

      <StegKort
        nr={4}
        titel="Skicka in kontrollen"
        beskrivning="Slå på klarmarkeringen när kontrollen är helt klar och spara. Utan klarmarkering sparas allt som utkast och du kan fortsätta senare."
        klar={klar}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold">
              <Switch checked={klar} onCheckedChange={setKlar} />
              Klarmarkera kontrollen
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {klar
                ? "Kontrollen räknas som genomförd och nästa deadline flyttas fram enligt frekvensen."
                : "Slå på när kontrollen är helt klar. Annars sparas den som utkast och deadline påverkas inte."}
            </p>
          </div>
          <Button onClick={spara} disabled={sparar} size="lg" className="shrink-0">
            {klar ? <CheckCircle2 className="mr-1.5 h-4 w-4" /> : <Save className="mr-1.5 h-4 w-4" />}
            {klar ? "Skicka in kontrollen" : befintlig ? "Uppdatera utkast" : "Spara utkast"}
          </Button>
        </div>

        {risk && (
          <AtgardFranAvvikelse
            open={atgardOppen}
            onOpenChange={setAtgardOppen}
            risk={risk}
            km={km}
            period={period}
            avvikelse={avvBeskrivning}
            utforandeId={sparatUtforandeId}
            onSkapad={() => qc.invalidateQueries({ queryKey: ["ik-atg", km.risk_id] })}
          />
        )}
      </StegKort>
      <Dialog open={inskickat} onOpenChange={setInskickat}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-lg p-6 sm:p-8">
          <DialogHeader className="items-center gap-3 text-center sm:text-center">
            <span aria-hidden="true" className="grid h-20 w-20 place-items-center rounded-full bg-brand-red/10 text-5xl">🎉</span>
            <DialogTitle className="font-hand text-4xl text-brand-red">Snyggt jobbat!</DialogTitle>
            <DialogDescription className="text-base font-semibold text-foreground">
              Kontrollen är inskickad.
            </DialogDescription>
          </DialogHeader>
          <p className="break-words text-center text-sm text-muted-foreground">
            {km.namn} · {period.etikett}
          </p>
          {bedomning === "avvikelse" && risk && (
            <Button variant="outline" onClick={() => { setInskickat(false); setAtgardOppen(true); }}>
              <AlertTriangle className="mr-2 h-4 w-4" /> Skapa åtgärd för avvikelsen
            </Button>
          )}
          <div className="mt-2 grid gap-3">
            <Button asChild size="lg">
              <Link to="/intern-kontroll/kontrollmoment" search={{ vy: "attgora" }}>
                <ClipboardCheck className="mr-2 h-4 w-4" /> Dokumentera nästa kontroll
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/intern-kontroll/kontrollmoment" search={{ vy: "alla" }}>
                <ListChecks className="mr-2 h-4 w-4" /> Till uppföljningen
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ── Avvikelse → åtgärd ─────────────────────────────────────────────────── */

function AtgardFranAvvikelse({
  open,
  onOpenChange,
  risk,
  km,
  period,
  avvikelse,
  utforandeId,
  onSkapad,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  risk: Risk;
  km: Kontrollmoment;
  period: Period;
  avvikelse: string;
  utforandeId: string | null;
  onSkapad: () => void;
}) {
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const [namn, setNamn] = useState(`Åtgärd: ${km.namn} (${period.etikett})`);
  const [beskrivning, setBeskrivning] = useState(avvikelse);
  const [ansvarig, setAnsvarig] = useState(km.ansvarig ?? "ingen");
  const [prioritet, setPrioritet] = useState<AtgardPrioritet>(1);
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [sparar, setSparar] = useState(false);

  useEffect(() => {
    if (open) setBeskrivning(avvikelse);
  }, [open, avvikelse]);

  const spara = async () => {
    if (!namn.trim()) return toast.error("Ange namn på åtgärden");
    setSparar(true);
    try {
      await skapaAtgard({
        risk_id: risk.id,
        namn: namn.trim(),
        beskrivning: beskrivning.trim() || null,
        ansvarig: ansvarig === "ingen" ? null : ansvarig,
        deadline: deadline || null,
        kontrollmoment_id: km.id,
        utforande_id: utforandeId,
        ursprung: "avvikelse",
        prioritet,
      });

      toast.success("Åtgärd skapad och kopplad till risken");
      onSkapad();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa åtgärd");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-brand-red" />
            Avvikelse noterad — skapa åtgärd?
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Avvikelser ska följas upp. Åtgärden kopplas till risken{" "}
            <span className="font-semibold text-foreground">{risk.titel}</span>.
          </p>
          <div>
            <Label>Åtgärd *</Label>
            <Input value={namn} onChange={(e) => setNamn(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={4} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Ansvarig</Label>
              <Select value={ansvarig} onValueChange={setAnsvarig}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ingen">Ingen ansvarig vald</SelectItem>
                  {(profiler.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.namn || p.epost}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Klar senast</Label>
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <Label>Prioritet</Label>
              <Select
                value={String(prioritet)}
                onValueChange={(v) => setPrioritet(Number(v) as AtgardPrioritet)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {([1, 2, 3] as AtgardPrioritet[]).map((p) => (
                    <SelectItem key={p} value={String(p)}>
                      {ATGARD_PRIORITET_LABEL[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground">
              Åtgärden kopplas till kontrollmomentet{" "}
              <span className="font-semibold text-foreground">{km.namn}</span> och märks som
              avvikelseåtgärd. Ansvarig får en notis.
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={sparar}>
            Inte nu
          </Button>
          <Button onClick={spara} disabled={sparar}>
            <ListChecks className="mr-1.5 h-4 w-4" /> Skapa åtgärd
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Planera-dialog ─────────────────────────────────────────────────────── */

function PlaneraDialog({
  km,
  onDone,
  startOpen = false,
}: {
  km: Kontrollmoment;
  onDone: () => void;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [namn, setNamn] = useState(km.namn);
  const [beskrivning, setBeskrivning] = useState(km.beskrivning ?? "");
  const [metod, setMetod] = useState(km.metod ?? "");
  const [urval, setUrval] = useState(km.urvalsbeskrivning ?? "");
  const [kalla, setKalla] = useState(km.kalla ?? "");
  const [mall, setMall] = useState(km.kommentarsmall ?? KOMMENTARSMALL_STANDARD);
  const [frekvens, setFrekvens] = useState<KontrollmomentFrekvens>(km.frekvens);
  const [status, setStatus] = useState<KontrollmomentStatus>(km.status);
  const [deadline, setDeadline] = useState(km.nasta_deadline ?? "");
  const [ansvarig, setAnsvarig] = useState<string>(km.ansvarig ?? "ingen");
  const [sparar, setSparar] = useState(false);
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const spara = async () => {
    if (!namn.trim()) return toast.error("Namn krävs");
    setSparar(true);
    try {
      const { error } = await supabase
        .from("kontrollmoment")
        .update({
          namn: namn.trim(),
          beskrivning: beskrivning.trim() || null,
          metod: metod.trim() || null,
          urvalsbeskrivning: urval.trim() || null,
          kalla: kalla.trim() || null,
          kommentarsmall: mall.trim() || null,
          frekvens,
          status,
          nasta_deadline: deadline || null,
          ansvarig: ansvarig === "ingen" ? null : ansvarig,
        })
        .eq("id", km.id);
      if (error) throw error;
      toast.success("Kontrollmomentet uppdaterat");
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings2 className="mr-1.5 h-4 w-4" /> Redigera kontrollen
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Planera kontrollmoment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Namn *</Label>
            <Input value={namn} onChange={(e) => setNamn(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={2} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
          <div>
            <Label>Metod / instruktion</Label>
            <RichText
              rows={3}
              value={metod}
              onChange={(e) => setMetod(e.target.value)}
              placeholder="Hur ska kontrollen genomföras steg för steg?"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Urval</Label>
              <Input
                value={urval}
                onChange={(e) => setUrval(e.target.value)}
                placeholder="t.ex. 10 stickprov per kvartal"
              />
            </div>
            <div>
              <Label>Källa / underlag</Label>
              <Input
                value={kalla}
                onChange={(e) => setKalla(e.target.value)}
                placeholder="t.ex. Agresso, avtalsdatabasen"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Frekvens</Label>
              <Select value={frekvens} onValueChange={(v) => setFrekvens(v as KontrollmomentFrekvens)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FREKVENS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      <span className="flex flex-col items-start">
                        <span>{l}</span>
                        <span className="text-xs text-muted-foreground">
                          {FREKVENS_BESKRIVNING[v as KontrollmomentFrekvens]}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as KontrollmomentStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(KM_STATUS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Nästa deadline</Label>
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Ansvarig</Label>
            <Select value={ansvarig} onValueChange={setAnsvarig}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ingen">Ingen ansvarig vald</SelectItem>
                {(profiler.data ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.namn || p.epost}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Kommentarsmall</Label>
            <RichText rows={5} value={mall} onChange={(e) => setMall(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={spara} disabled={sparar}>
            Spara
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Bilagor ────────────────────────────────────────────────────────────── */

function BilagorFlik({ kmId }: { kmId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const q = useQuery({ queryKey: ["ik-bilagor", kmId], queryFn: () => fetchBilagor(kmId) });
  const bilagor = q.data ?? [];

  const upload = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return toast.error("Filen är för stor (max 20 MB)");
    setUploading(true);
    try {
      const path = `${kmId}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage
        .from("kontroll-bilagor")
        .upload(path, file, { contentType: file.type || undefined });
      if (upErr) throw upErr;
      const namn =
        (user?.user_metadata as { full_name?: string } | undefined)?.full_name ||
        user?.email ||
        null;
      const { error } = await supabase.from("kontrollbilaga").insert({
        kontrollmoment_id: kmId,
        filnamn: file.name,
        storage_path: path,
        storlek: file.size,
        mime_typ: file.type || null,
        uppladdad_av: user?.id ?? null,
        uppladdad_av_namn: namn,
      });
      if (error) throw error;
      toast.success("Bilaga uppladdad");
      qc.invalidateQueries({ queryKey: ["ik-bilagor", kmId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte ladda upp");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const ladda = async (b: KontrollBilaga) => {
    const { data, error } = await supabase.storage
      .from("kontroll-bilagor")
      .createSignedUrl(b.storage_path, 60);
    if (error || !data) return toast.error("Kunde inte hämta filen");
    window.open(data.signedUrl, "_blank");
  };

  const taBort = async (b: KontrollBilaga) => {
    await supabase.storage.from("kontroll-bilagor").remove([b.storage_path]);
    const { error } = await supabase.from("kontrollbilaga").delete().eq("id", b.id);
    if (error) return toast.error("Kunde inte ta bort");
    toast.success("Bilaga borttagen");
    qc.invalidateQueries({ queryKey: ["ik-bilagor", kmId] });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Paperclip className="h-3.5 w-3.5" /> {bilagor.length} bevis/underlag
        </span>
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
        <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
          <Upload className="mr-1.5 h-4 w-4" />
          {uploading ? "Laddar upp…" : "Ladda upp"}
        </Button>
      </div>
      {bilagor.length === 0 ? (
        <Tomt text="Bifoga stickprovslistor, skärmbilder, protokoll eller rapporter som bevis på genomförd kontroll." />
      ) : (
        <ul className="divide-y divide-border">
          {bilagor.map((b) => (
            <li key={b.id} className="flex items-center gap-2 py-2">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{b.filnamn}</div>
                <div className="text-xs text-muted-foreground">
                  {b.uppladdad_av_namn ?? "Okänd"} · {b.created_at.slice(0, 10)}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => ladda(b)}>
                <Download className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-brand-red hover:text-brand-red"
                onClick={() => taBort(b)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Egna anteckningar ──────────────────────────────────────────────────── */

function EgnaAnteckningar({ kmId }: { kmId: string }) {
  const q = useQuery({ queryKey: ["ik-anteckning", kmId], queryFn: () => fetchAnteckning(kmId) });
  const [text, setText] = useState<string | null>(null);
  const [sparar, setSparar] = useState(false);
  const varde = text ?? q.data ?? "";

  const spara = async () => {
    setSparar(true);
    try {
      await sparaAnteckning(kmId, varde);
      toast.success("Anteckning sparad");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <StickyNote className="h-3.5 w-3.5" /> Endast du ser dina egna anteckningar.
      </p>
      <RichText rows={10} value={varde} onChange={(e) => setText(e.target.value)} />
      <Button size="sm" onClick={spara} disabled={sparar}>
        <Save className="mr-1.5 h-4 w-4" /> Spara anteckning
      </Button>
    </div>
  );
}

/* eslint-disable-next-line @typescript-eslint/no-unused-vars */
const _ikoner = { History, AlertTriangle };

function Steg({
  nr,
  titel,
  children,
}: {
  nr: string;
  titel: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-brand-red/30 bg-brand-red/10 text-[11px] font-bold uppercase text-brand-red">
          {nr}
        </span>
        <h3 className="font-sans text-sm font-bold">{titel}</h3>
      </div>
      <div className="pl-8">{children}</div>
    </section>
  );
}
