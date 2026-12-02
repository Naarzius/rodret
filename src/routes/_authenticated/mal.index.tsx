import { kanAndraMal } from "@/lib/mal-redigering";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { EnhetsplanExport } from "@/components/enhetsplan-export";
import { DelomradesMal } from "@/components/delomrades-mal";
import { Enhetsaterkoppling } from "@/components/enhetsaterkoppling";
import { useDelomraden } from "@/lib/delomraden";
import { RadighetsNotis } from "@/components/hallbarhet/ansvar-ruta";
import { VyRad } from "@/components/vy-rad";
import { Stycken } from "@/components/stycken";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { PageHeader, PageContent } from "@/components/page-header";
import { Hjalp } from "@/components/hjalp";
import { HJALPTEXTER } from "@/lib/hjalptexter";
import { FramtidsbildKort } from "@/components/framtidsbild-kort";
import {
  fetchOrganisationsenheter,
  fetchVerksamhetsmal,
  fetchUppfoljningarForPeriod,
  fetchAktiviteterForMalIds,
  type Aktivitet,
  fetchAffarsplansmal,
  fetchMalomraden,
  descendantsOf,
  MAL_STATUS_LABEL,
  type MalStatus,
  type Organisationsenhet,
  type Verksamhetsmal,
  type Uppfoljning,
  type Malomrade,
  type Affarsplansmal,
} from "@/lib/data";
import { kopieraMalFranAr } from "@/lib/mal-kopiera.functions";
import { PeriodProvider, PeriodSelector, usePeriod } from "@/components/period-selector";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrafikljusBadge } from "@/components/trafikljus";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Plus, Clock, CheckCircle2, XCircle, Send, ChevronRight, Building2,
  Compass, Target, Layers, ArrowLeft, ArrowRight, Copy, ClipboardList, ListChecks, Pencil, Trash2,
  Hammer, Wallet,
  ChevronDown,
  Check,
} from "lucide-react";
import { z } from "zod";
import arrowHero from "@/assets/planera-arrow-hero.png";
import { MalOverblick } from "@/components/mal-overblick";
import { SkickaInUtkast } from "@/components/skicka-in-utkast";
import { DraTillbakaInskick } from "@/components/dra-tillbaka-inskick";
import { visaMalverkstadIngang } from "@/lib/malverkstad-ingang";


const KONCERN = "__koncern__";

const searchSchema = z.object({
  omrade: z.string().optional(),
  affars: z.string().optional(),
  enhet: z.string().optional(),
  vy: z.enum(["mina", "registrera"]).optional(),
});

export const Route = createFileRoute("/_authenticated/mal/")({
  head: () => ({ meta: [
    { title: "Planera verksamheten | Rodret Organisationen" },
    { name: "description", content: "Enhetens verksamhetsmål och gemensamma Målverkstad i Rodret." },
    { property: "og:title", content: "Planera verksamheten | Rodret Organisationen" },
    { property: "og:description", content: "Enhetens verksamhetsmål och gemensamma Målverkstad i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (raw) => searchSchema.parse(raw),
  component: () => (
    <PeriodProvider>
      <MalFlode />
    </PeriodProvider>
  ),
});

const statusColor: Record<MalStatus, string> = {
  utkast: "bg-muted text-muted-foreground",
  inskickad: "bg-amber-100 text-amber-900 border-amber-300",
  godkand: "bg-emerald-100 text-emerald-900 border-emerald-300",
  avvisad: "bg-red-100 text-red-900 border-red-300",
};

function StatusPill({ status }: { status: MalStatus }) {
  const Icon =
    status === "godkand" ? CheckCircle2 :
    status === "inskickad" ? Send :
    status === "avvisad" ? XCircle : Clock;
  return (
    <Badge className={`border ${statusColor[status]}`}>
      <Icon className="mr-1 h-3 w-3" />
      {MAL_STATUS_LABEL[status]}
    </Badge>
  );
}

type MalHubView = "lista" | "registrera";

function MalFlode() {
  const { period, ar } = usePeriod();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const perm = usePermissions();
  const delomraden = useDelomraden();
  const { scope, setScope } = useScope();
  // En länk med ?enhet= flyttar den gemensamma vyn dit, så att menyn och sidan alltid visar samma sak.
  useEffect(() => {
    if (!search.enhet) return;
    setScope({ mode: "enhet", enhetId: search.enhet });
    navigate({ to: "/mal", search: (prev) => ({ ...prev, enhet: undefined }), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.enhet]);
  const qc = useQueryClient();
  const kopieraFn = useServerFn(kopieraMalFranAr);
  const [kopieraOpen, setKopieraOpen] = useState(false);
  const [kopieraBusy, setKopieraBusy] = useState(false);

  // Vyvalet ligger i adressen så att bakåtknappen går ett steg i taget.
  const view: MalHubView = search.vy === "registrera" ? "registrera" : "lista";
  const setView = (v: MalHubView) => {
    if (v === "registrera") {
      navigate({ to: "/mal", search: (prev) => ({ ...prev, vy: "registrera" as const }) });
      return;
    }
    // "Tillbaka till mina mål" lämnar guiden helt, oavsett hur djupt man klickat.
    navigate({ to: "/mal", search: {} });
  };

  const runKopiera = async () => {
    setKopieraBusy(true);
    try {
      const r = await kopieraFn({ data: { franAr: ar - 1, tillAr: ar } });
      if (r.kopieradeMal === 0 && r.hoppadOver === 0) {
        toast.info(`Inga mål att kopiera från ${ar - 1}`);
      } else {
        toast.success(`Kopierade ${r.kopieradeMal} mål från ${ar - 1}`, {
          description: `${r.kopieradeMatt} nyckeltal, ${r.kopieradeAktiviteter} aktiviteter · ${r.hoppadOver} hoppade över (fanns redan)`,
        });
      }
      qc.invalidateQueries({ queryKey: ["mal-lista"] });
      qc.invalidateQueries({ queryKey: ["mal", ar] });
    } catch (e) {
      toast.error("Kunde inte kopiera", {
        description: e instanceof Error ? e.message : "Okänt fel",
      });
    } finally {
      setKopieraBusy(false);
      setKopieraOpen(false);
    }
  };


  // Utan explicit val i URL:en följer vi den globala vyn (chefens egen enhet),
  // så att man inte råkar registrera mål på koncernnivå. Saknas vy men chefen
  // bara har behörighet på en enhet väljs den enheten automatiskt.
  const enhetVal =
    search.enhet ??
    (scope.mode === "enhet"
      ? scope.enhetId
      : !perm.isAdmin && perm.egnaEnhetIds.length === 1
        ? perm.egnaEnhetIds[0]
        : KONCERN);
  const omradeId = search.omrade ?? null;
  const affarsId = search.affars ?? null;

  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const omradenQ = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affarsQ = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const malQ = useQuery({ queryKey: ["mal-lista", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const forraArQ = useQuery({
    queryKey: ["mal-antal", ar - 1],
    queryFn: async () => {
      const { count } = await supabase.from("verksamhetsmal").select("id", { count: "exact", head: true }).eq("ar", ar - 1);
      return count ?? 0;
    },
  });
  const uppfQ = useQuery({
    queryKey: ["uppf", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });
  // "Mina mål" = alla mål inom den enhet man tittar på (inte bara de man själv
  // råkade skapa) — annars försvinner mål som registrerats av t.ex. en kollega
  // eller under en annan inloggning.
  const minaMalIds = useMemo(() => {
    const orgsLista = orgsQ.data ?? [];
    const ids =
      enhetVal === KONCERN
        ? new Set(orgsLista.map((o) => o.id))
        : descendantsOf(enhetVal, orgsLista);
    return (malQ.data ?? []).filter((m) => ids.has(m.enhet_id)).map((m) => m.id);
  }, [malQ.data, orgsQ.data, enhetVal]);
  const aktiviteterQ = useQuery({
    queryKey: ["aktiviteter-mina", ar, minaMalIds.join(",")],
    queryFn: () => fetchAktiviteterForMalIds(minaMalIds),
    enabled: minaMalIds.length > 0,
  });

  const orgs = orgsQ.data ?? [];
  const orgById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);
  const uppfMap = useMemo(
    () => new Map((uppfQ.data ?? []).map((u) => [u.mal_id, u])),
    [uppfQ.data],
  );

  const scopeIds = useMemo(() => {
    if (enhetVal === KONCERN) return new Set(orgs.map((o) => o.id));
    return descendantsOf(enhetVal, orgs);
  }, [enhetVal, orgs]);

  const alla = malQ.data ?? [];
  const affars = affarsQ.data ?? [];
  const omraden = omradenQ.data ?? [];

  // Mål inom vald enhet-scope
  const malInomEnhet = useMemo(
    () => alla.filter((m) => scopeIds.has(m.enhet_id)),
    [alla, scopeIds],
  );

  // Enhetens egna mål (som chefen arbetar med) respektive underenheternas mål
  // (som bara följs). På koncernnivå finns inga "egna" mål — allt är överblick.
  const egnaMal = useMemo(
    () => (enhetVal === KONCERN ? [] : malInomEnhet.filter((m) => m.enhet_id === enhetVal)),
    [malInomEnhet, enhetVal],
  );
  const underenheternasMal = useMemo(
    () => (enhetVal === KONCERN ? malInomEnhet : malInomEnhet.filter((m) => m.enhet_id !== enhetVal)),
    [malInomEnhet, enhetVal],
  );

  // Antal mål per målområde
  const antalPerOmrade = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of malInomEnhet) {
      const a = affars.find((x) => x.id === m.affarsplansmal_id);
      const oid = a?.malomrade_id;
      if (!oid) continue;
      map.set(oid, (map.get(oid) ?? 0) + 1);
    }
    return map;
  }, [malInomEnhet, affars]);

  // Antal mål per affärsmål (inom valt målområde och scope)
  const antalPerAffars = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of malInomEnhet) {
      if (!m.affarsplansmal_id) continue;
      map.set(m.affarsplansmal_id, (map.get(m.affarsplansmal_id) ?? 0) + 1);
    }
    return map;
  }, [malInomEnhet]);

  const valtOmrade = omradeId ? omraden.find((o) => o.id === omradeId) ?? null : null;
  const valtAffars = affarsId ? affars.find((a) => a.id === affarsId) ?? null : null;
  const affarsIOmrade = valtOmrade
    ? affars.filter((a) => a.malomrade_id === valtOmrade.id)
    : [];

  const visadeMal = useMemo(() => {
    if (!valtAffars) return [];
    return malInomEnhet.filter((m) => m.affarsplansmal_id === valtAffars.id);
  }, [valtAffars, malInomEnhet]);

  const enhetLabel =
    enhetVal === KONCERN ? "Organisationen koncern" : orgById.get(enhetVal)?.namn ?? "—";

  const niva: 0 | 1 | 2 = valtAffars ? 2 : valtOmrade ? 1 : 0;

  const goto = (patch: { omrade?: string | null; affars?: string | null; enhet?: string | null }) => {
    // Enhetsbyte är ett filter, inte ett steg — det ska inte lägga en post i historiken.
    const baraEnhet = Object.keys(patch).length === 1 && "enhet" in patch;
    navigate({
      to: "/mal",
      replace: baraEnhet,
      search: (prev: Record<string, string | undefined>) => {
        const next: Record<string, string | undefined> = { ...prev };
        for (const k of ["omrade", "affars", "enhet"] as const) {
          if (k in patch) {
            const v = patch[k];
            next[k] = v === null ? undefined : v ?? next[k];
          }
        }
        return next;
      },
    });
  };

  const attGranska = alla.filter((m) => m.status === "inskickad").length;
  const minaAntal = malInomEnhet.length;

  const farRegistrera = perm.isAdmin || perm.malEnhetIds.size > 0 || perm.minaDelomraden.length > 0;
  const farOppnaVerkstad = visaMalverkstadIngang(farRegistrera, perm.accessibleEnhetIds);

  const backBtn = (
    <Button variant="ghost" size="sm" onClick={() => setView("lista")} className="-ml-2">
      <ArrowLeft className="mr-1 h-4 w-4" />
      Tillbaka till mina mål
    </Button>
  );

  const kopieraDialog = (
    <AlertDialog open={kopieraOpen} onOpenChange={setKopieraOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Kopiera mål från {ar - 1} till {ar}?</AlertDialogTitle>
          <AlertDialogDescription>
            Alla dina mål från {ar - 1} kopieras som <strong>utkast</strong> för {ar},
            tillsammans med nyckeltal och aktiviteter. Uppföljningar och trafikljus kopieras inte.
            Mål som redan finns för {ar} hoppas över.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={kopieraBusy}>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={runKopiera} disabled={kopieraBusy}>
            {kopieraBusy ? "Kopierar…" : `Kopiera från ${ar - 1}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  // Knappen visas bara när det faktiskt finns mål från föregående år att kopiera.
  const kopieraKnapp = perm.malEnhetIds.size > 0 && (forraArQ.data ?? 0) > 0 ? (
    <Button variant="outline" onClick={() => setKopieraOpen(true)}>
      <Copy className="mr-1.5 h-4 w-4" />
      Kopiera från {ar - 1}
    </Button>
  ) : null;

  if (view === "lista") {
    return (
      <>
        <PageHeader
          eyebrow="Planera din verksamhet"
          title={`Sätt kursen för ${ar}`}
          description="Här registrerar, redigerar och tar du bort verksamhetsmål. Trafikljus och periodkommentarer gör du i Följ upp verksamheten."
          actions={
            <div className="flex w-full flex-wrap items-center gap-3">
              <PeriodSelector />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {enhetVal !== KONCERN && <EnhetsplanExport enhetId={enhetVal} namn={enhetLabel} ar={ar} />}
                {kopieraKnapp}
                <SkickaInUtkast
                  mal={malQ.data ?? []}
                  enhetNamn={(id) => (orgsQ.data ?? []).find((o) => o.id === id)?.namn ?? ""}
                />
              </div>
            </div>
          }
        />
        {kopieraDialog}
        <PageContent>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <EnhetValjare
              orgs={orgs}
              value={enhetVal}
              onChange={() => {}}
            />
            {period === "Budget" && <Button variant="outline" size="sm" asChild><Link to="/uppfoljningar" search={{ vy: "kommentera" }}><Wallet className="mr-1.5 h-4 w-4" />Kommentar till budget</Link></Button>}
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate({ to: "/uppfoljningar" })}
              className="ml-auto"
            >
              Följ upp verksamheten
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>

          {enhetVal !== KONCERN && (
            <div className="mb-6">
              <Enhetsaterkoppling key={`${enhetVal}-${ar}`} enhetId={enhetVal} ar={ar} />
              <FramtidsbildKort
                enhetId={enhetVal}
                enhetNamn={(orgsQ.data ?? []).find((o) => o.id === enhetVal)?.namn ?? ""}
                ar={ar}
              />
            </div>
          )}

          {farRegistrera && (
            <div className="mb-8 grid gap-6 md:grid-cols-2">
              <div className="relative">
              <div className="absolute right-4 top-4 z-10"><Hjalp text={HJALPTEXTER["/mal/ny"]} /></div>
              <button
                onClick={() => setView("registrera")}
                className="group relative h-full w-full overflow-hidden rounded-2xl border-2 border-brand-burgundy/30 bg-gradient-to-br from-white via-white to-brand-burgundy/5 p-8 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-brand-burgundy hover:shadow-xl"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-burgundy/15 text-brand-burgundy">
                  <Plus className="h-7 w-7" />
                </div>
                <h2 className="mt-1 font-sans text-2xl font-bold">Registrera nytt verksamhetsmål</h2>
                <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
                  Guide i tre steg — välj målområde och affärsmål, beskriv målet och lägg till
                  aktiviteter för din enhet.
                </p>
                <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-burgundy">
                  Registrera mål
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
              </div>
              <div className="relative">
              <div className="absolute right-4 top-4 z-10"><Hjalp text={HJALPTEXTER["/malverkstan"]} /></div>
              <button
                onClick={() => navigate({ to: "/malverkstan" })}
                className="group relative h-full w-full overflow-hidden rounded-2xl border-2 border-brand-teal/30 bg-gradient-to-br from-white via-white to-brand-teal/5 p-8 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-brand-teal hover:shadow-xl"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal">
                  <Hammer className="h-7 w-7" />
                </div>
                <h2 className="mt-1 font-sans text-2xl font-bold">Målverkstaden</h2>
                <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
                  Ta fram målen tillsammans med ditt team. Processtöd för planeringsdagen — från
                  nuläge och idéer till prioritering och beslutade mål.
                </p>
                <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-teal">
                  Öppna Målverkstaden
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
              </div>
            </div>

          )}




          {!farRegistrera && farOppnaVerkstad && (
            <div className="mb-8">
              <Button variant="outline" onClick={() => navigate({ to: "/malverkstan" })}>
                <Hammer className="mr-2 h-4 w-4" />
                Öppna Målverkstaden
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}

          {enhetVal !== KONCERN && <DelomradesMal enhetId={enhetVal} mal={egnaMal} aktiviteter={aktiviteterQ.data ?? []} />}
          {(delomraden.data ?? []).some((d) => d.enhet_id === enhetVal) && underenheternasMal.length > 0 && <MalOverblick inbaddad mal={underenheternasMal} omraden={omraden} affars={affars} orgs={orgs} uppfoljningar={new Map()} onOpen={(id) => navigate({ to: "/mal/$malId", params: { malId: id } })} />}
          {perm.userId && !(delomraden.data ?? []).some((d) => d.enhet_id === enhetVal) ? (
            <MinaMalSektion
              alla={egnaMal}
              userId={perm.userId}
              omraden={omraden}
              affars={affars}
              aktiviteter={aktiviteterQ.data ?? []}
              onOpen={(id) => navigate({ to: "/mal/$malId", params: { malId: id } })}
              onEdit={(id) => navigate({ to: "/mal/redigera/$malId", params: { malId: id } })}
              underAntal={underenheternasMal.length}
              underRubrik={enhetVal === KONCERN ? "Alla mål i bolaget" : "Underenheternas mål"}
              underenheter={
                <MalOverblick
                  inbaddad
                  mal={underenheternasMal}
                  omraden={omraden}
                  affars={affars}
                  orgs={orgs}
                  uppfoljningar={new Map()}
                  onOpen={(id) => navigate({ to: "/mal/$malId", params: { malId: id } })}
                />
              }
            />
          ) : null}
          {minaAntal === 0 && (
            <p className="flex items-center justify-center gap-2 py-4 text-center font-serif text-sm text-muted-foreground">
              <Target className="h-4 w-4 shrink-0" />
              Inga verksamhetsmål registrerade än. De mål ni registrerar hamnar här.
            </p>
          )}

          <div className="relative mx-auto mt-12 w-full max-w-3xl">
            <div
              className="absolute top-[6%] right-[6%] -translate-y-1/2 rotate-[-8deg] font-hand text-4xl text-brand-red md:text-5xl"
              aria-hidden="true"
            >
              Mitt i prick!
            </div>
            <img
              src={arrowHero}
              alt="Streckgubbe skjuter en pil mot en piltavla"
              loading="lazy"
              width={1920}
              height={640}
              className="h-auto w-full"
            />
          </div>
        </PageContent>
      </>
    );
  }



  return (
    <>
      <PageHeader
        eyebrow="Planera verksamhet"
        title="Registrera dina verksamhetsmål"
        description="Följ guiden nedan — välj målområde, sedan affärsmål, och skapa ditt verksamhetsmål."
        actions={
          <>
            <PeriodSelector />
            {kopieraKnapp}
          </>
        }
      />

      {kopieraDialog}

      <PageContent>
        <div className="mb-4">{backBtn}</div>

        {/* Enhetsväljare */}
        <EnhetValjare
          orgs={orgs}
          value={enhetVal}
          onChange={() => {}}
        />


        {/* Nivå 0 — Målområden (guiden överst) */}
        {niva === 0 && (
          <section>
            <div className="mb-6 overflow-hidden rounded-xl border-2 border-brand-red bg-brand-red text-white shadow-md">
              <div className="p-6">
                <div className="font-hand text-base text-white/90">Här registrerar du dina mål</div>
                <div className="mt-1 font-sans text-2xl font-extrabold">
                  Registrera nytt verksamhetsmål
                </div>
                <p className="mt-2 max-w-3xl font-serif text-base leading-relaxed text-white/95">
                  Följ guiden i tre steg: <strong>1)</strong> välj målområde nedan, <strong>2)</strong> välj vilket affärsmål ditt mål bidrar till, <strong>3)</strong> beskriv ditt verksamhetsmål.
                </p>
                <p className="mt-1 font-serif text-sm text-white/80">
                  Dina redan registrerade mål listas längre ner på sidan.
                </p>
              </div>
            </div>

            {enhetVal !== KONCERN && (
              <div className="mb-6"><RadighetsNotis enhetId={enhetVal} /></div>
            )}

            <NivaHeader
              icon={<Layers className="h-5 w-5" />}
              rubrik="Steg 1: Välj målområde"
              underrubrik={`Klicka på ett målområde för att gå vidare till steg 2. Visar mål för ${enhetLabel}.`}
            />

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {omraden.map((o) => {
                const antal = antalPerOmrade.get(o.id) ?? 0;
                const antalAffars = affars.filter((a) => a.malomrade_id === o.id).length;
                return (
                  <button
                    key={o.id}
                    onClick={() => goto({ omrade: o.id })}
                    className="group text-left transition-transform duration-200 hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.98]"
                  >
                    <Card
                      className="h-full border-2 transition-all duration-200 group-hover:shadow-xl"
                      style={{ borderColor: (o.farg ?? "#b91c1c") + "40" }}
                    >
                      <CardContent className="p-5">
                        <div
                          className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: o.farg ?? "#b91c1c" }}
                        >
                          <Layers className="h-5 w-5" />
                        </div>
                        <div className="font-sans text-lg font-bold">{o.titel}</div>
                        {o.beskrivning && (
                          <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={o.beskrivning} />
                        )}
                        <div className="mt-4 flex items-center justify-between">
                          <div className="text-xs text-muted-foreground">
                            {antalAffars} affärsmål · {antal} verksamhetsmål
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                );
              })}
              {omraden.length === 0 && (
                <p className="col-span-full font-serif text-muted-foreground">
                  Inga målområden registrerade för {ar}.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Nivå 1 — Affärsmål inom valt område */}
        {niva === 1 && valtOmrade && (
          <section>
            <NivaHeader
              icon={<Compass className="h-5 w-5" />}
              rubrik="Steg 2: Välj affärsmål"
              underrubrik="Läs målbilden för området och välj det affärsmål ditt verksamhetsmål ska bidra till. Då går du vidare till steg 3."
              accent={valtOmrade.farg ?? undefined}
            />
            <header className="mb-8 mt-2">
              <div className="flex items-center gap-2 font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: valtOmrade.farg ?? "#c8102e" }}
                />
                Målområde
              </div>
              <h2 className="mt-2 font-sans text-2xl font-bold text-foreground">
                {valtOmrade.titel}
              </h2>
              {valtOmrade.beskrivning && (
                <div
                  className="mt-4 max-w-4xl rounded-xl border border-border/70 border-l-4 bg-card px-6 py-5 shadow-sm"
                  style={{ borderLeftColor: valtOmrade.farg ?? "#c8102e" }}
                >
                  <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Målbild för området
                  </div>
                  <Stycken className="font-serif text-base leading-relaxed text-foreground/85" text={valtOmrade.beskrivning} />
                </div>
              )}
            </header>
            <p className="mb-3 font-sans text-sm font-semibold text-foreground">
              Välj det affärsmål ditt verksamhetsmål ska bidra till
            </p>
            <div className="space-y-3">
              {affarsIOmrade.map((a, idx) => {
                const nr = a.titel.match(/^\s*(\d+)[.)]\s*/);
                const siffra = nr ? nr[1] : String(idx + 1);
                const titelUtanNr = nr ? a.titel.slice(nr[0].length) : a.titel;
                return (
                  <button
                    key={a.id}
                    onClick={() => navigate({ to: "/mal/ny", search: { affars: a.id } as never })}
                    className="group w-full text-left transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <Card className="border-border/70 transition-all duration-200 group-hover:border-brand-red/40 group-hover:shadow-lg">
                      <CardContent className="flex items-start gap-4 p-4">
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-sans text-lg font-bold text-white"
                          style={{ backgroundColor: valtOmrade.farg ?? "#b91c1c" }}
                        >
                          {siffra}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-sans text-base font-bold">{titelUtanNr}</div>
                          {a.affarsplan_text && (
                            <Stycken className="mt-1 font-serif text-sm leading-relaxed text-foreground/90" text={a.affarsplan_text} />
                          )}
                          {a.beskrivning && (
                            <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={a.beskrivning} />
                          )}
                          {a.indikatorer && (
                            <p className="mt-2 font-serif text-xs leading-relaxed text-muted-foreground">
                              <span className="font-hand not-italic">Följs upp med: </span>
                              {a.indikatorer}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 self-center rounded-full bg-brand-red px-3 py-1.5 text-sm font-semibold text-white opacity-90 transition-opacity group-hover:opacity-100">
                          <Plus className="h-4 w-4" />
                          Skapa mål
                        </div>
                        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
                      </CardContent>
                    </Card>
                  </button>
                );
              })}

              {affarsIOmrade.length === 0 && (
                <p className="font-serif text-muted-foreground">
                  Inga affärsmål registrerade i detta målområde.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Nivå 2 — Verksamhetsmål */}
        {niva === 2 && valtOmrade && valtAffars && (
          <section>
            <NivaHeader
              icon={<Target className="h-5 w-5" />}
              rubrik={`Steg 3: Verksamhetsmål för "${valtAffars.titel}"`}
              underrubrik={`Visar mål för ${enhetLabel}. Klicka på ett mål för att öppna det.`}
              accent={valtOmrade.farg ?? undefined}
            />
            <div
              className="mb-4 space-y-3 rounded-lg border-l-4 bg-muted/40 p-4"
              style={{ borderLeftColor: valtOmrade.farg ?? "#c8102e" }}
            >
              {valtOmrade.beskrivning && (
                <div>
                  <div className="font-hand text-sm text-muted-foreground">Målområde</div>
                  <div className="font-sans text-sm font-bold">{valtOmrade.titel}</div>
                  <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={valtOmrade.beskrivning} />
                </div>
              )}
              {(valtAffars.beskrivning || valtAffars.affarsplan_text) && (
                <div>
                  <div className="font-hand text-sm text-muted-foreground">Affärsmål</div>
                  <div className="font-sans text-sm font-bold">{valtAffars.titel}</div>
                  {valtAffars.affarsplan_text && (
                    <Stycken className="mt-1 font-serif text-sm leading-relaxed text-foreground/90" text={valtAffars.affarsplan_text} />
                  )}
                  {valtAffars.beskrivning && (
                    <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={valtAffars.beskrivning} />
                  )}
                  {valtAffars.indikatorer && (
                    <p className="mt-2 font-serif text-xs leading-relaxed text-muted-foreground">
                      <span className="font-hand">Följs upp med: </span>
                      {valtAffars.indikatorer}
                    </p>
                  )}
                </div>
              )}
            </div>
            {visadeMal.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center">
                  <Target className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="font-serif text-muted-foreground">
                    Inga verksamhetsmål är kopplade till detta affärsmål för {enhetLabel} än.
                  </p>
                  <Button className="mt-4" onClick={() => navigate({ to: "/mal/ny", search: { affars: valtAffars.id } as never })}>
                    <Plus className="mr-1.5 h-4 w-4" />
                    Skapa nytt verksamhetsmål
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <MalStatusGrupper
                mal={visadeMal}
                orgById={orgById}
                uppfMap={uppfMap}
                onOpen={(id) => navigate({ to: "/mal/$malId", params: { malId: id } })}
                onNytt={() => navigate({ to: "/mal/ny", search: { affars: valtAffars.id } as never })}
                period={period}
              />
            )}
          </section>
        )}

      </PageContent>
    </>
  );
}


/* ── Enhetsväljare ───────────────────────────────────────────────────── */

function EnhetValjare(_props: {
  orgs: Organisationsenhet[];
  value: string;
  onChange: (v: string) => void;
}) {
  return <VyRad className="mb-4" />;
}

/* ── Röd tråd (breadcrumb) ───────────────────────────────────────────── */

function RodTraden({
  niva,
  enhetLabel,
  omradeLabel,
  affarsLabel,
  onBackTop,
  onBackOmrade,
}: {
  niva: 0 | 1 | 2;
  enhetLabel: string;
  omradeLabel: string | null;
  affarsLabel: string | null;
  onBackTop: () => void;
  onBackOmrade: () => void;
}) {
  const steg = [
    { key: "enhet", ikon: Building2, label: enhetLabel, active: true, done: true },
    { key: "omrade", ikon: Layers, label: omradeLabel ?? "Målområde", active: niva >= 1, done: niva >= 1 },
    { key: "affars", ikon: Compass, label: affarsLabel ?? "Affärsmål", active: niva >= 2, done: niva >= 2 },
    { key: "verk", ikon: Target, label: "Verksamhetsmål", active: niva >= 2, done: false },
  ];

  return (
    <div className="mb-6 rounded-lg border border-brand-red/20 bg-gradient-to-br from-white to-brand-cream/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        {niva > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={niva === 2 ? onBackOmrade : onBackTop}
            className="h-7 -ml-2 text-brand-red hover:bg-brand-red/10"
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Tillbaka
          </Button>
        )}
        <span className="font-hand text-base text-brand-red">Den röda tråden</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {steg.map((s, i) => {
          const Icon = s.ikon;
          const isLast = i === steg.length - 1;
          return (
            <div key={s.key} className="flex items-center gap-2">
              <div
                className={
                  "flex items-center gap-2 rounded-full border-2 px-3 py-1.5 transition-all " +
                  (s.done
                    ? "border-brand-red bg-brand-red text-white"
                    : s.active
                      ? "border-brand-red bg-white text-brand-red"
                      : "border-border bg-white text-muted-foreground")
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="font-sans text-xs font-bold uppercase tracking-wide">
                  {s.label}
                </span>
              </div>
              {!isLast && (
                <div className={"h-0.5 w-8 " + (s.done ? "bg-brand-red" : "bg-border")} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const GUIDE_STEG = ["Välj målområde", "Välj affärsmål", "Beskriv verksamhetsmålet"];

function StegIndikator({ aktuellt }: { aktuellt: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Var du är i guiden" className="mb-6 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 font-sans text-sm font-semibold text-brand-red">
        Du är på steg {aktuellt} av 3
      </div>
      <ol className="flex items-start">
        {GUIDE_STEG.map((namn, i) => {
          const nr = i + 1;
          const klar = nr < aktuellt;
          const nu = nr === aktuellt;
          return (
            <li key={namn} className="flex flex-1 items-start last:flex-none" aria-current={nu ? "step" : undefined}>
              <div className="flex flex-col items-center gap-2 text-center">
                <div
                  className={
                    "flex h-12 w-12 items-center justify-center rounded-full border-2 font-sans text-lg font-bold transition-all " +
                    (nu
                      ? "scale-110 border-brand-red bg-brand-red text-white shadow-md"
                      : klar
                        ? "border-brand-red bg-brand-red/10 text-brand-red"
                        : "border-border bg-background text-muted-foreground")
                  }
                >
                  {klar ? <Check className="h-5 w-5" /> : nr}
                </div>
                <span
                  className={
                    "max-w-[9rem] font-sans text-sm " +
                    (nu ? "font-bold text-foreground" : "text-muted-foreground")
                  }
                >
                  {namn}
                </span>
              </div>
              {nr < 3 && (
                <div className={"mx-3 mt-6 h-1 flex-1 rounded-full " + (klar ? "bg-brand-red" : "bg-border")} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function NivaHeader({
  icon,
  rubrik,
  underrubrik,
  accent,
}: {
  icon: React.ReactNode;
  rubrik: string;
  underrubrik: string;
  accent?: string;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: accent ?? "#b91c1c" }}
      >
        {icon}
      </div>
      <div>
        <h2 className="font-sans text-lg font-bold">{rubrik}</h2>
        <p className="font-serif text-sm text-muted-foreground">{underrubrik}</p>
      </div>
    </div>
  );
}

/* ── Status-grupperade verksamhetsmål ─────────────────────────────────── */

const GRUPPER: {
  status: MalStatus;
  rubrik: string;
  hjalp: string;
  ton: string;
  ikon: typeof Clock;
}[] = [
  {
    status: "utkast",
    rubrik: "Utkast — dina att jobba vidare med",
    hjalp: "Färdigställ och skicka in till målgranskarna för granskning.",
    ton: "border-muted-foreground/30 bg-muted/30",
    ikon: Clock,
  },
  {
    status: "inskickad",
    rubrik: "Väntar på granskning",
    hjalp: "Målgranskarna tittar på formulering och koppling till affärsmålen. Du kan inte godkänna dina egna mål.",
    ton: "border-amber-300 bg-amber-50/60",
    ikon: Send,
  },
  {
    status: "avvisad",
    rubrik: "Avvisade — behöver revideras",
    hjalp: "Se granskarens kommentar, justera målet och skicka in på nytt.",
    ton: "border-red-300 bg-red-50/60",
    ikon: XCircle,
  },
  {
    status: "godkand",
    rubrik: "Godkända — följ upp löpande",
    hjalp: "Målen är fastställda. Kommentera nyckeltal och aktiviteter i modulen ”Följ upp din verksamhet”.",
    ton: "border-emerald-300 bg-emerald-50/60",
    ikon: CheckCircle2,
  },
];

function MalStatusGrupper({
  mal,
  orgById,
  uppfMap,
  onOpen,
  onNytt,
  period,
}: {
  mal: Verksamhetsmal[];
  orgById: Map<string, Organisationsenhet>;
  uppfMap: Map<string, Uppfoljning>;
  onOpen: (id: string) => void;
  onNytt: () => void;
  period: string;
}) {
  const byStatus = useMemo(() => {
    const map = new Map<MalStatus, Verksamhetsmal[]>();
    for (const m of mal) {
      const arr = map.get(m.status) ?? [];
      arr.push(m);
      map.set(m.status, arr);
    }
    return map;
  }, [mal]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-card p-3">
        {GRUPPER.map((g) => {
          const n = byStatus.get(g.status)?.length ?? 0;
          const Icon = g.ikon;
          return (
            <div key={g.status} className="flex items-center gap-2 text-sm">
              <Icon className="h-4 w-4 text-muted-foreground" />
              <span className="font-sans font-bold">{n}</span>
              <span className="text-muted-foreground">{MAL_STATUS_LABEL[g.status].toLowerCase()}</span>
            </div>
          );
        })}
        <div className="ml-auto">
          <Button size="sm" onClick={onNytt}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nytt mål för detta affärsmål
          </Button>
        </div>
      </div>

      {GRUPPER.map((g) => {
        const list = byStatus.get(g.status) ?? [];
        if (list.length === 0) return null;
        const Icon = g.ikon;
        return (
          <section key={g.status} className={"rounded-lg border-2 " + g.ton}>
            <header className="flex items-start gap-3 px-4 py-3 border-b border-border/50">
              <Icon className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="font-sans text-sm font-bold">
                  {g.rubrik} <span className="text-muted-foreground">· {list.length}</span>
                </div>
                <div className="font-serif text-xs text-muted-foreground">{g.hjalp}</div>
              </div>
            </header>
            <ul className="divide-y divide-border/60">
              {list.map((m) => {
                const org = orgById.get(m.enhet_id);
                const parent = org?.parent_id ? orgById.get(org.parent_id) : null;
                const trStatus = uppfMap.get(m.id)?.status ?? "ingen";
                return (
                  <li key={m.id}>
                    <button
                      onClick={() => onOpen(m.id)}
                      className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-white/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-sans text-sm font-semibold">{m.titel}</div>
                        <div className="text-xs text-muted-foreground">
                          {org?.namn ?? "—"}
                          {parent && <span> · {parent.namn}</span>}
                          {m.agare && <span> · Ägare: {m.agare}</span>}
                        </div>
                      </div>
                      {g.status === "godkand" && (
                        <div className="shrink-0 text-right">
                          <TrafikljusBadge status={trStatus} size="sm" />
                          <div className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                            {period}
                          </div>
                        </div>
                      )}
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/* ── Mina mål ─────────────────────────────────────────────────────────── */

function MinaMalSektion({
  alla,
  userId,
  omraden,
  affars,
  aktiviteter,
  onOpen,
  onEdit,
  underenheter,
  underAntal = 0,
  underRubrik = "Underenheternas mål",
}: {
  alla: Verksamhetsmal[];
  userId: string;
  omraden: Malomrade[];
  affars: Affarsplansmal[];
  aktiviteter: Aktivitet[];
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  underenheter?: React.ReactNode;
  underAntal?: number;
  underRubrik?: string;
}) {
  const perm = usePermissions();
  const [flik, setFlik] = useState<"mina" | "under">(alla.length === 0 && underAntal > 0 ? "under" : "mina");
  const [oppen, setOppen] = useState(false);
  const aktPerMal = useMemo(() => {
    const map = new Map<string, { totalt: number; klara: number }>();
    for (const a of aktiviteter) {
      const rad = map.get(a.mal_id) ?? { totalt: 0, klara: 0 };
      rad.totalt += 1;
      if (a.status === "klar") rad.klara += 1;
      map.set(a.mal_id, rad);
    }
    return map;
  }, [aktiviteter]);
  // Listan är redan filtrerad på vald enhet-scope av föräldern.
  const mina = alla;

  const grupperat = useMemo(() => {
    // omrade -> affarsmal -> mål
    const map = new Map<string | null, Map<string | null, Verksamhetsmal[]>>();
    for (const m of mina) {
      const a = m.affarsplansmal_id
        ? affars.find((x) => x.id === m.affarsplansmal_id) ?? null
        : null;
      const oid = a?.malomrade_id ?? null;
      const aid = a?.id ?? null;
      let inner = map.get(oid);
      if (!inner) {
        inner = new Map();
        map.set(oid, inner);
      }
      const list = inner.get(aid) ?? [];
      list.push(m);
      inner.set(aid, list);
    }
    return map;
  }, [mina, affars]);

  if (mina.length === 0 && underAntal === 0) return null;

  const omradenSorted = [
    ...omraden.filter((o) => grupperat.has(o.id)),
    ...(grupperat.has(null) ? [null] : []),
  ];

  const statusOrdning: Record<string, number> = { avvisad: 0, utkast: 1, inskickad: 2, godkand: 3 };

  const flikKlass = (aktiv: boolean) =>
    "rounded-md px-3 py-1.5 font-sans text-sm font-semibold transition-colors " +
    (aktiv ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground");

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-border bg-card">
      <div className={"flex flex-wrap items-center gap-3 px-5 py-4" + (oppen ? " border-b border-border" : "")}>
        <p className="basis-full pl-8 font-sans text-xs font-semibold uppercase tracking-wider text-brand-teal">
          Här finns dina registrerade mål
        </p>
        <button
          type="button"
          onClick={() => setOppen((v) => !v)}
          aria-expanded={oppen}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${oppen ? "" : "-rotate-90"}`}
          />
          <span className="font-sans text-xl font-extrabold leading-tight">
            Verksamhetsmål{" "}
            <span className="text-muted-foreground">({mina.length} st)</span>
          </span>
          {underAntal > 0 && (
            <span className="rounded-full border border-brand-teal/30 bg-brand-teal/10 px-3 py-1 font-sans text-sm font-semibold text-brand-teal">
              + {underAntal} mål hos underenheter
            </span>
          )}
          {!oppen && (
            <span className="font-serif text-sm text-muted-foreground">
              {mina.length} egna{underAntal > 0 ? ` · ${underAntal} hos underenheter` : ""} – klicka för att visa
            </span>
          )}
        </button>
        {oppen && underAntal > 0 && (
          <div className="ml-auto inline-flex rounded-lg bg-muted p-1" role="tablist">
            <button type="button" role="tab" aria-selected={flik === "mina"} onClick={() => setFlik("mina")} className={flikKlass(flik === "mina")}>
              Mina mål · {mina.length}
            </button>
            <button type="button" role="tab" aria-selected={flik === "under"} onClick={() => setFlik("under")} className={flikKlass(flik === "under")}>
              {underRubrik} · {underAntal}
            </button>
          </div>
        )}
        {oppen && (
          <p className="basis-full pl-8 font-serif text-sm text-muted-foreground">
            {flik === "mina"
              ? "Klicka på ett mål för att öppna det."
              : "Här följer du målen, men de ändras av respektive enhet."}
          </p>
        )}
      </div>

      {oppen && flik === "mina" && mina.length === 0 && (
        <p className="p-6 text-center font-serif text-sm text-muted-foreground">
          Du har inte registrerat några egna mål ännu.
          {underAntal > 0 && (
            <>
              {" "}Underenheterna har {underAntal} mål –{" "}
              <button type="button" onClick={() => setFlik("under")} className="font-semibold text-primary underline underline-offset-2">
                visa dem
              </button>.
            </>
          )}
        </p>
      )}
      {oppen && flik === "mina" && mina.length > 0 && <div className="space-y-4 p-5">
        {omradenSorted.map((o) => {
          const oid = o?.id ?? null;
          const inner = grupperat.get(oid)!;
          const farg = o?.farg ?? "#94a3b8";
          const affarsIOmrade = [
            ...affars
              .filter((a) => a.malomrade_id === oid && inner.has(a.id))
              .sort((a, b) => a.sortering - b.sortering),
            ...(inner.has(null) ? [null] : []),
          ];
          const antal = Array.from(inner.values()).reduce((s, l) => s + l.length, 0);
          return (
            <div key={oid ?? "__utan"} className="overflow-hidden rounded-xl border border-border bg-card" style={{ borderLeft: `5px solid ${farg}` }}>
              {/* Målområde */}
              <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-4 py-3">
                <span className="h-4 w-4 rounded" style={{ backgroundColor: farg }} />
                <span className="font-sans text-sm font-extrabold uppercase tracking-wide">
                  Målområde: {o?.titel ?? "Utan målområde"}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 font-sans text-xs font-semibold text-muted-foreground shadow-sm">
                  {antal} mål
                </span>
              </div>

              {affarsIOmrade.map((a) => {
                const aid = a?.id ?? null;
                const list = [...(inner.get(aid) ?? [])].sort(
                  (x, y) =>
                    (statusOrdning[x.status] ?? 9) - (statusOrdning[y.status] ?? 9) ||
                    x.titel.localeCompare(y.titel, "sv"),
                );
                return (
                  <section key={aid ?? "__utan"} className="px-4 pt-3 pb-1">
                    <header className="mb-1 flex flex-col gap-0.5">
                      <span className="font-sans text-[11px] font-bold uppercase tracking-wider text-brand-teal">
                        Affärsmål
                      </span>
                      <h3 className="font-serif text-sm text-muted-foreground">
                        {a ? a.titel : "Utan affärsmål"}
                      </h3>
                    </header>

                    <div className="divide-y divide-border">
                      {list.map((m) => {
                        const akt = aktPerMal.get(m.id);
                        return (
                          <div
                            key={m.id}
                            className="-mx-2 flex flex-wrap items-center gap-3 rounded-md px-2 py-3 transition-colors hover:bg-muted/40 md:flex-nowrap"
                          >
                            <button
                              onClick={() => onOpen(m.id)}
                              className="group min-w-0 flex-1 text-left"
                            >
                              <span className="block font-sans text-base font-bold text-brand-ink group-hover:underline">
                                {m.titel}
                              </span>
                              <span className="mt-0.5 block font-serif text-xs text-muted-foreground">
                                {m.agare ? `${m.agare} · ` : ""}
                                {akt && akt.totalt > 0
                                  ? `${akt.klara}/${akt.totalt} aktiviteter klara`
                                  : "Inga aktiviteter registrerade"}
                              </span>
                            </button>

                            {m.avslutad_at && (
                              <Badge className="shrink-0 border border-border bg-muted text-muted-foreground">
                                Avslutat mål
                              </Badge>
                            )}
                            {(m.status === "utkast" || m.status === "avvisad") && perm.kanRedigeraMalI(m.enhet_id, m.delomrade_id) && (
                              <div className="shrink-0">
                                <SkickaInUtkast mal={[m]} enhetNamn={() => ""} enskilt />
                              </div>
                            )}
                            {m.status === "inskickad" && (
                              <div className="shrink-0"><DraTillbakaInskick mal={m} kompakt /></div>
                            )}
                            <div className="shrink-0">
                              <StatusPill status={m.status} />
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {m.status === "godkand" && (
                                <Link
                                  to="/uppfoljningar"
                                  className="mr-1 inline-flex items-center gap-1 font-sans text-xs font-semibold text-brand-teal hover:underline"
                                >
                                  Följ upp målet
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              )}
              {kanAndraMal(m.status, !!m.avslutad_at, perm.kanRedigeraMalI(m.enhet_id, m.delomrade_id)) && <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`Redigera ${m.titel}`} title="Redigera" onClick={() => onEdit(m.id)}>
                                <Pencil className="h-4 w-4" />
                              </Button>}
                              <RaderaMalKnapp mal={m} />
                              <ChevronRight
                                className="h-4 w-4 shrink-0 cursor-pointer text-muted-foreground"
                                onClick={() => onOpen(m.id)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        })}
      </div>}
      {oppen && flik === "under" && underenheter && <div className="p-2 md:p-3">{underenheter}</div>}
    </section>
  );
}

function RaderaMalKnapp({ mal }: { mal: Verksamhetsmal }) {
  const qc = useQueryClient();
  const perm = usePermissions();
  const [busy, setBusy] = useState(false);
  if (!perm.kanRedigeraMalI(mal.enhet_id, mal.delomrade_id)) return null;

  const radera = async () => {
    setBusy(true);
    const { error } = await supabase.from("verksamhetsmal").delete().eq("id", mal.id);
    setBusy(false);
    if (error) {
      toast.error("Kunde inte radera målet: " + error.message);
      return;
    }
    toast.success("Målet är raderat");
    qc.invalidateQueries();
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Radera ${mal.titel}`}
          title="Radera"
          className="h-9 w-9 text-muted-foreground hover:bg-brand-red/10 hover:text-brand-red"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Vill du verkligen radera målet?</AlertDialogTitle>
          <AlertDialogDescription>
            ”{mal.titel}” tas bort tillsammans med sina aktiviteter, mått och uppföljningar.
            Det går inte att ångra.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Nej, behåll</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className="bg-brand-red hover:bg-brand-red/90"
            onClick={(e) => {
              e.preventDefault();
              void radera();
            }}
          >
            {busy ? "Raderar…" : "Ja, radera"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
