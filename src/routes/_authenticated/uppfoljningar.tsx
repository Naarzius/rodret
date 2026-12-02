import { harTidigareSteg } from "@/lib/tillbaka";
import { BudgetPlanering } from "@/components/budget-planering";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { Aktivitetsmedverkande, MedverkandeLista } from "@/components/aktivitetsmedverkande";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";
import { tolkaTal, giltigtTal, europeisktTal, visaTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { VyRad } from "@/components/vy-rad";
import { UnderenheternasMalLasning } from "@/components/underenheternas-mal-lasning";
import { KlarFilter, matcharKlarFilter, raknaKlar, type KlarFilterVal } from "@/components/klar-filter";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useMemo, useState, useEffect, useRef, createContext, useContext } from "react";
import { useScope } from "@/lib/scope-context";
import { PageHeader, PageContent } from "@/components/page-header";
import kompassHero from "@/assets/uppfoljning-kompass-hero.png";
import { PeriodProvider, usePeriod } from "@/components/period-selector";
import {
  fetchOrganisationsenheter,
  fetchVerksamhetsmal,
  fetchUppfoljningarForPeriod,
  fetchEkonomikommentarerForPeriod,
  fetchEnhetUppfoljningarForPeriod,
  fetchAffarsplansmal,
  fetchMalomraden,
  fetchMattForMal,
  fetchMattvardenForMal,
  fetchAktiviteterForMalIds,
  markEnhetKlar,
  unmarkEnhetKlar,
  saveOvergripandeKommentar,
  markOvergripandeKlar,
  unmarkOvergripandeKlar,
  descendantsOf,
  AVSLUTAD_UTFALL_LABEL,
  type Organisationsenhet,
  type Verksamhetsmal,
  type Uppfoljning,
  type Ekonomikommentar,
  type EnhetUppfoljning,
  type Affarsplansmal,
} from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { TrafikljusDot } from "@/components/trafikljus";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { rikTextTillPlain } from "@/lib/rik-text";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel,
} from "@/components/ui/select";



import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import {
  CheckCircle2, Save, Wallet, ChevronDown, ChevronRight, Sparkles, Lock, Building2,
  MessageSquare, PackageCheck, Send, Info, Flag, ArrowRight, ArrowLeft,
  ClipboardCheck, ListChecks, Circle, Trophy, Gauge, Loader2, AlertTriangle,
  GitBranch,
} from "lucide-react";

import type { Trafikljus, Period } from "@/lib/types";
import { PERIOD_LABEL, TRAFIKLJUS_LABEL, AKTIVITET_LABEL } from "@/lib/types";
import { mattHarPeriod } from "@/lib/matt-perioder";
import type { Aktivitet } from "@/lib/data";
import { aiSammanfattaLage, type AiSammanfattningResult } from "@/lib/ai-sammanfattning.functions";
import { aiFoereslaOvergripande } from "@/lib/ai-reflektion.functions";
import { ArSelectItems } from "@/components/ar-select-items";
import { UppgiftLista, PersonSelect, usePersonNamn } from "@/components/uppgift-lista";
import { skickaPaminnelse } from "@/lib/uppgifter";
import { usePeriodOppen, PeriodOppenBanner, PeriodOppenKnapp } from "@/components/period-las";
import { Bell, Pencil, Plus, X } from "lucide-react";



export const Route = createFileRoute("/_authenticated/uppfoljningar")({
  head: () => ({ meta: [
    { title: "Följ upp verksamheten | Rodret Organisationen" },
    { name: "description", content: "Följ upp mål, aktiviteter och nyckeltal i Rodret för Organisationen." },
    { property: "og:title", content: "Följ upp verksamheten | Rodret Organisationen" },
    { property: "og:description", content: "Följ upp mål, aktiviteter och nyckeltal i Rodret för Organisationen." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  /** Vyvalet ligger i adressen så att webbläsarens bakåtknapp går ett steg i taget. */
  validateSearch: (
    s: Record<string, unknown>,
  ): { vy?: "lopande" | "kommentera"; steg?: 1 | 2 | 3 } => {
    const ut: { vy?: "lopande" | "kommentera"; steg?: 1 | 2 | 3 } = {};
    if (s['vy'] === "lopande" || s['vy'] === "kommentera") ut.vy = s['vy'];
    const steg = Number(s['steg']);
    if (steg === 1 || steg === 2 || steg === 3) ut.steg = steg;
    return ut;
  },
  component: () => (
    <PeriodProvider>
      <UppfoljningarShell />
    </PeriodProvider>
  ),
});

const KONCERN_VALUE = "__koncern__";

/**
 * Speglar globala scope-väljaren: chefen landar på sin egen enhet.
 * Byter användaren enhet i sidomenyn följer vyn med; lokal nivåväljare
 * kan därefter ändras fritt tills scopet ändras igen.
 */
function useEnhetScopeId(): [string, (v: string) => void] {
  const { scope, setScope } = useScope();
  const scopeId = scope.mode === "enhet" ? scope.enhetId : KONCERN_VALUE;
  const setScopeId = (v: string) =>
    setScope(v === KONCERN_VALUE ? { mode: "org" } : { mode: "enhet", enhetId: v });
  return [scopeId, setScopeId];
}




type HubView = "hub" | "lopande" | "kommentera";

/** Låter den löpande vyn skicka användaren till periodkommentarerna, där status sätts. */
const GaTillKommentarerContext = createContext<(() => void) | null>(null);

function UppfoljningarShell() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const view: HubView = search.vy ?? "hub";

  const oppna = (v: HubView) =>
    navigate({ to: "/uppfoljningar", search: v === "hub" ? {} : { vy: v } });

  /** Går bakåt i historiken så att bakåtknappen och "Tillbaka till val" gör samma sak. */
  const tillbakaTillVal = () => {
    if (harTidigareSteg(router.history.location.state)) router.history.back();
    else navigate({ to: "/uppfoljningar", search: {} });
  };

  return (
    <GaTillKommentarerContext.Provider value={() => oppna("kommentera")}>
      {view === "hub" ? (
        <UppfoljningarHub onPick={oppna} />
      ) : view === "lopande" ? (
        <LopandeUppfoljning onBack={tillbakaTillVal} />
      ) : (
        <Uppfoljningar onBack={tillbakaTillVal} />
      )}
    </GaTillKommentarerContext.Provider>
  );
}

function UppfoljningarHub({ onPick }: { onPick: (v: HubView) => void }) {
  const { ar } = usePeriod();
  return (
    <>
      <PageHeader
        eyebrow="Följ upp din verksamhet"
        title={`Håll kursen för ${ar}`}
        description="Jobba löpande med mål och aktiviteter, eller kommentera perioden formellt."
      />
      <PageContent>
        <div className="grid gap-6 md:grid-cols-2">
          <button
            onClick={() => onPick("lopande")}
            className="group relative overflow-hidden rounded-2xl border-2 border-brand-teal/30 bg-gradient-to-br from-white via-white to-brand-teal/5 p-8 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-brand-teal hover:shadow-xl"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal">
              <ListChecks className="h-7 w-7" />
            </div>
            <h2 className="mt-1 font-sans text-2xl font-bold">
              Löpande uppföljning av mina verksamhetsmål
            </h2>
            <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
              Se alla dina registrerade mål och aktiviteter samlat. Bocka av aktiviteter, skriv korta
              anteckningar och markera hela mål som klara. Trafikljuset sätts i periodkommentarerna.
            </p>
            <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-teal">
              Öppna löpande uppföljning
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          <button
            onClick={() => onPick("kommentera")}
            className="group relative overflow-hidden rounded-2xl border-2 border-brand-burgundy/30 bg-gradient-to-br from-white via-white to-brand-burgundy/5 p-8 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-brand-burgundy hover:shadow-xl"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-burgundy/15 text-brand-burgundy">
              <ClipboardCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-1 font-sans text-2xl font-bold">
              Kommentera verksamhetsmål &amp; ekonomi
            </h2>
            <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
              Gör den formella periodiska uppföljningen — kommentera målen och ekonomin för T1, T2,
              T3 eller bokslut, klarmarkera och skicka in för din enhet.
            </p>
            <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-burgundy">
              Öppna periodkommentarer
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>

        <div className="mt-8">
          <h3 className="mb-3 font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Stöd och överblick
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {[
              { to: "/oversikt" as const, icon: Gauge, titel: "Läget just nu", text: "Trafikljus per period för din enhet och enheterna under." },
              { to: "/styrkedjan" as const, icon: GitBranch, titel: "Den röda tråden", text: "Hela kedjan från affärsmål till era mål – med trafikljus." },
            ].map((k) => (
              <Link
                key={k.to}
                to={k.to}
                className="group flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-brand-red/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
                  <k.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-sans text-sm font-bold">{k.titel}</div>
                  <div className="text-xs text-muted-foreground">{k.text}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand-red" />
              </Link>
            ))}
          </div>
        </div>

        <div className="relative mx-auto mt-12 w-full max-w-4xl">
          <div
            className="absolute top-[8%] right-[8%] -translate-y-1/2 rotate-[-6deg] font-hand text-5xl text-brand-red md:text-6xl"
            aria-hidden="true"
          >
            Mål i sikte!
          </div>
          <img
            src={kompassHero}
            alt="Streckgubbe på kulle som spanar med kikare"
            loading="lazy"
            width={1600}
            height={700}
            className="h-auto w-full"
          />
        </div>
      </PageContent>
    </>
  );
}

function Uppfoljningar({ onBack }: { onBack: () => void }) {
  const { period, ar } = usePeriod();
  const [scopeId, setScopeId] = useEnhetScopeId();

  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const mal = useQuery({ queryKey: ["mal", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const affarsplansmalQ = useQuery({ queryKey: ["affarsplansmal", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const uppf = useQuery({
    queryKey: ["uppf", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });
  const ekonomi = useQuery({
    queryKey: ["ekonomi", ar, period],
    queryFn: () => fetchEkonomikommentarerForPeriod(ar, period),
  });
  const enhetKlar = useQuery({
    queryKey: ["enhet-uppf", ar, period],
    queryFn: () => fetchEnhetUppfoljningarForPeriod(ar, period),
  });

  const orgs = orgsQ.data ?? [];
  const orgById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);
  const uppfMap = useMemo(
    () => new Map((uppf.data ?? []).map((u) => [u.mal_id, u])),
    [uppf.data],
  );
  const ekonomiMap = useMemo(
    () => new Map((ekonomi.data ?? []).map((e) => [e.enhet_id, e])),
    [ekonomi.data],
  );
  const enhetKlarMap = useMemo(
    () => new Map((enhetKlar.data ?? []).map((e) => [e.enhet_id, e])),
    [enhetKlar.data],
  );



  // Scope: koncern = alla enheter; annars alla ättlingar till vald enhet
  const scopeIds = useMemo(() => {
    if (scopeId === KONCERN_VALUE) return new Set(orgs.map((o) => o.id));
    return descendantsOf(scopeId, orgs);
  }, [scopeId, orgs]);

  const visadeMal = useMemo(
    () => (mal.data ?? []).filter((m) => scopeIds.has(m.enhet_id)),
    [mal.data, scopeIds],
  );

  // Enheter (nivå 3+) grupperade under avdelning (nivå 3) för selector
  const avdelningar = orgs.filter((o) => o.niva === 3).sort((a, b) => a.sortering - b.sortering);
  const enheterByAvdelning = useMemo(() => {
    const map = new Map<string, Organisationsenhet[]>();
    for (const avd of avdelningar) {
      const desc = descendantsOf(avd.id, orgs);
      const list = sorteraHierarkiskt(
        orgs.filter((o) => desc.has(o.id) && o.id !== avd.id && o.niva >= 4),
      );
      map.set(avd.id, list);
    }
    return map;
  }, [orgs, avdelningar]);

  const activeEnhetIds = useMemo(
    () => Array.from(new Set(visadeMal.map((m) => m.enhet_id))),
    [visadeMal],
  );

  // Enheter som har minst en underenhet — för dem krävs sammanfattning
  const harUnderenheter = useMemo(() => {
    const s = new Set<string>();
    for (const o of orgs) if (o.parent_id) s.add(o.parent_id);
    return s;
  }, [orgs]);

  const ekoKlara = activeEnhetIds.filter((eid) => !!ekonomiMap.get(eid)?.klarmarkerad_at).length;
  // På en vald enhet skriver man bara sin egen ekonomikommentar; underenheternas läses.
  const egnaEkoEnhetIds = useMemo(
    () => (scopeId === KONCERN_VALUE ? activeEnhetIds : [scopeId]),
    [scopeId, activeEnhetIds],
  );
  const underEkoEnhetIds = useMemo(
    () => activeEnhetIds.filter((eid) => !egnaEkoEnhetIds.includes(eid)),
    [activeEnhetIds, egnaEkoEnhetIds],
  );
  // Egna mål = målen på den valda nivån. Underenheternas mål läses i överblicksrutan.
  const egnaMal = useMemo(
    () => visadeMal.filter((m) => egnaEkoEnhetIds.includes(m.enhet_id)),
    [visadeMal, egnaEkoEnhetIds],
  );
  const [klarFilter, setKlarFilter] = useState<KlarFilterVal>("alla");
  // Sammanfattningssteget gäller bara den valda enheten själv (om den har underenheter).
  // Underenheternas egna sammanfattningar läses i stället i överblicksrutan.
  const sammEnhetIds = useMemo(() => {
    if (scopeId === KONCERN_VALUE) {
      return orgs
        .filter((o) => !o.parent_id && harUnderenheter.has(o.id))
        .sort((a, b) => a.sortering - b.sortering)
        .map((o) => o.id);
    }
    return harUnderenheter.has(scopeId) ? [scopeId] : [];
  }, [scopeId, orgs, harUnderenheter]);

  const visaSamm = sammEnhetIds.length > 0;
  // Enheter med underenheter skriver bara sammanfattningen — ingen egen extra ekonomiruta.
  const egnaEkoUtanSamm = useMemo(
    () => egnaEkoEnhetIds.filter((eid) => !sammEnhetIds.includes(eid)),
    [egnaEkoEnhetIds, sammEnhetIds],
  );
  const totaltSteg = 3;
  const startSteg = Route.useSearch().steg ?? null;
  const [oppetSteg, setOppetSteg] = useState<1 | 2 | 3 | null>(startSteg);
  const toggleSteg = (n: 1 | 2 | 3) => setOppetSteg((v) => (v === n ? null : n));
  useEffect(() => {
    if (!startSteg) return;
    setOppetSteg(startSteg);
    const t = setTimeout(() => {
      document.getElementById(`uppf-steg-${startSteg}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 300);
    return () => clearTimeout(t);
  }, [startSteg]);


  const scopeLabel =
    scopeId === KONCERN_VALUE ? "Hela organisationen (koncernnivå)" : orgById.get(scopeId)?.namn ?? "—";

  if (period === "Budget") {
    return (
      <>
        <PageHeader
          eyebrow="Följ upp din verksamhet"
          title={`Planera verksamheten ${ar} – mål & budget`}
          description="Under den här perioden registrerar du årets mål och skriver en kort kommentar till budgeten. Uppföljningen börjar i Prognos T1."
        />
        <PageContent>
          <button
            onClick={onBack}
            className="mb-4 inline-flex items-center gap-1 font-sans text-sm font-semibold text-brand-teal hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Tillbaka till val
          </button>
          <BigPeriodSelector />
          <section className="mt-6 space-y-4 border-y border-border bg-card p-5 text-card-foreground sm:p-6">
              <h2 className="font-sans text-xl font-bold text-brand-ink">1. Registrera årets mål</h2>
              <p className="font-serif text-base text-muted-foreground">
                Lägg in era verksamhetsmål, nyckeltal och aktiviteter och skicka in dem för granskning. Här sätter man
                inga trafikljus. Uppföljningen börjar i Prognos T1.
              </p>
              {!mal.isPending && !mal.isError && <div className="grid grid-cols-1 gap-2 border-t border-border pt-4 sm:grid-cols-3 sm:gap-6">
                {[
                  { namn: "Registrerade mål", antal: visadeMal.length },
                  { namn: "Väntar på granskning", antal: visadeMal.filter((m) => m.status === "inskickad").length },
                  { namn: "Godkända mål", antal: visadeMal.filter((m) => m.status === "godkand").length },
                ].map((s) => <div key={s.namn} className="flex min-w-0 items-baseline gap-3"><div className="font-sans text-2xl font-bold tabular-nums text-brand-teal">{s.antal}</div><div className="text-sm text-muted-foreground">{s.namn}</div></div>)}
              </div>}
              <Button asChild><Link to="/mal"><ArrowRight className="mr-2 h-4 w-4" />Gå till mina mål</Link></Button>
          </section>
          <BudgetPlanering enhetId={scopeId === KONCERN_VALUE ? null : scopeId} namn={scopeLabel} ar={ar} orgs={orgs} mal={visadeMal} scopeIds={scopeIds} />
        </PageContent>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Följ upp din verksamhet"
        title={`${PERIOD_LABEL[period]}-uppföljning ${ar}`}
        description="Här kommenterar du dina mål och ekonomin för perioden. Att målet är helt färdigt avslutar du på målets egen sida."
      />
      <PageContent>
        <button
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-1 font-sans text-sm font-semibold text-brand-teal hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Tillbaka till val
        </button>
        {/* Stor periodväljare — det första man gör */}
        <BigPeriodSelector />
        <PeriodOppenBanner ar={ar} period={period} etikett={`${PERIOD_LABEL[period]} ${ar}`} />




        <div><VyRad /></div>


        {/* Översikt + AI-sammanfattning */}
        <OverblickPanel
          rubrik={scopeLabel}
          period={period}
          ar={ar}
          visadeMal={visadeMal}
          uppfMap={uppfMap}
          ekonomier={(ekonomi.data ?? []).filter((e) => scopeIds.has(e.enhet_id))}
          orgById={orgById}
        />




        {/* Rubrik för stegflödet */}
        <div className="mt-10 overflow-hidden rounded-2xl border-l-4 border-brand-teal bg-brand-teal/5 ring-1 ring-brand-teal/15">
          <div className="px-6 py-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="font-sans text-2xl font-bold text-brand-ink">
                Så här gör du – steg för steg
              </h2>
              <span className="rounded-full bg-brand-teal/15 px-2.5 py-1 font-sans text-[11px] font-bold text-brand-teal">
                {totaltSteg} STEG
              </span>
            </div>
            <p className="mt-2 max-w-3xl font-serif text-base text-muted-foreground">
              Följ stegen uppifrån och ned — klicka på en ruta för att fälla ut den. När alla steg är
              klara låses inlämningen upp längst ned.
            </p>
          </div>
        </div>


        {/* Stegen — klicka för att fälla ut */}
        <div className="mt-6 space-y-4">
          {/* Steg 1 — Verksamhetsmål */}
          <div id="uppf-steg-1" className="scroll-mt-6" />
          <StegSektion
            nummer={1}
            totaltSteg={totaltSteg}
            titel={`Kommentera målen för ${period}`}
            underrubrik={`Gör så här: sätt trafikljus, skriv kommentar och klarmarkera varje mål för ${period}`}
            ikon={<CheckCircle2 className="h-5 w-5" />}
            klara={
              egnaMal.filter((m) => !!m.avslutad_at || !!uppfMap.get(m.id)?.klarmarkerad_at).length
            }
            totalt={egnaMal.length}
            oppen={oppetSteg === 1}
            onToggle={() => toggleSteg(1)}
            gorSaHar={[
              "Öppna ett mål i listan nedan.",
              `Sätt trafikljus: grönt = går enligt plan, gult = osäkert, rött = risk att vi inte når målet i ${period}.`,
              "Skriv en kort kommentar om vad som hänt och vad ni gör härnäst.",
              "Klicka Klarmarkera. Då räknas målet som färdigkommenterat för perioden — det betyder inte att målet är uppnått.",
              ...(visaSamm
                ? [
                    "Läs underenheternas mål och kommentarer längst ned och skriv en samlad text om målen för hela enheten — AI kan väva ihop den åt dig.",
                  ]
                : []),
            ]}
          >
            {egnaMal.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <span className="font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">Visa</span>
                <KlarFilter value={klarFilter} onChange={setKlarFilter} antal={raknaKlar(egnaMal, uppfMap)} />
              </div>
            )}
            <div className="space-y-8">
              {(() => {
                const affLista = affarsplansmalQ.data ?? [];
                const affById = new Map(affLista.map((a) => [a.id, a]));
                const grupper = new Map<string, Verksamhetsmal[]>();
                const filtrerade = egnaMal.filter((m) => matcharKlarFilter(klarFilter, m, uppfMap.get(m.id)));
                if (egnaMal.length > 0 && filtrerade.length === 0) {
                  return (
                    <p className="font-serif text-sm text-muted-foreground">Inga mål matchar valet. Välj "Alla" för att se alla mål.</p>
                  );
                }
                for (const m of filtrerade) {
                  const key = m.affarsplansmal_id ?? "__ingen__";
                  const arr = grupper.get(key) ?? [];
                  arr.push(m);
                  grupper.set(key, arr);
                }
                const ordning: string[] = [
                  ...affLista.filter((a) => grupper.has(a.id)).map((a) => a.id),
                  ...(grupper.has("__ingen__") ? ["__ingen__"] : []),
                ];

                if (egnaMal.length === 0) {
                  if (visadeMal.length > 0) {
                    const nivaNamn = scopeId === KONCERN_VALUE ? "Hela organisationen" : orgById.get(scopeId)?.namn ?? "Den här nivån";
                    return (
                      <UnderenheternasMalLasning
                        nivaNamn={nivaNamn}
                        mal={visadeMal}
                        affLista={affLista}
                        orgById={orgById}
                        uppfMap={uppfMap}
                      />
                    );
                  }
                  return (
                    <Card className="border-dashed">
                      <CardContent className="p-8 text-center font-serif text-muted-foreground">
                        Inga mål för aktuellt urval. Välj en annan nivå eller period.
                      </CardContent>
                    </Card>
                  );
                }

                return ordning.map((key) => {
                  const gruppMal = grupper.get(key) ?? [];
                  const aff = key === "__ingen__" ? null : affById.get(key);
                  const klara = gruppMal.filter((m) => !!m.avslutad_at || !!uppfMap.get(m.id)?.klarmarkerad_at).length;
                  return (
                    <section
                      key={key}
                      className="rounded-2xl border-2 border-brand-teal/25 bg-brand-teal/[0.03] shadow-sm overflow-hidden"
                    >
                      <header className="flex flex-wrap items-center gap-3 border-b-2 border-brand-teal/25 bg-brand-teal/[0.08] px-5 py-3">
                        <span className="rounded-full bg-brand-teal px-2.5 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-white">
                          Affärsmål
                        </span>
                        <h3 className="font-sans text-lg font-bold text-brand-ink">
                          {aff ? aff.titel : "Ej kopplat till affärsmål"}
                        </h3>
                        <span className="ml-auto rounded-full bg-brand-green/15 px-2.5 py-1 font-sans text-[11px] font-bold text-brand-green">
                          {klara}/{gruppMal.length} klara
                        </span>
                      </header>
                      <div className="space-y-3 p-4">
                        {gruppMal.map((m) => {
                          if (m.avslutad_at) {
                            return (
                              <MalKortAvslutat
                                key={m.id}
                                mal={m}
                                enhetNamn={orgById.get(m.enhet_id)?.namn ?? "—"}
                              />
                            );
                          }
                          const u = uppfMap.get(m.id);
                          return (
                            <MalKort
                              key={m.id}
                              mal={m}
                              enhetNamn={orgById.get(m.enhet_id)?.namn ?? "—"}
                              ar={ar}
                              period={period}
                              initialStatus={u?.status ?? "ingen"}
                              initialKommentar={u?.kommentar ?? ""}
                              klarmarkeradAt={u?.klarmarkerad_at ?? null}
                            />
                          );
                        })}
                      </div>
                    </section>
                  );
                });
              })()}
            </div>

            {visaSamm && (
              <div className="mt-8 space-y-5 border-t border-border/70 pt-6">
                {sammEnhetIds.map((eid) => {
                  const row = enhetKlarMap.get(eid);
                  return (
                    <div key={eid} className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-sans text-sm font-bold">
                          Underenheternas mål · {orgById.get(eid)?.namn ?? "—"}
                        </span>
                        <span className="rounded-full bg-brand-red/15 px-2 py-0.5 font-sans text-[10px] font-bold text-brand-red">
                          SAMMANFATTNING OBLIGATORISK
                        </span>
                      </div>
                      <UnderenheterOverblick
                        enhetId={eid}
                        orgs={orgs}
                        alltMal={mal.data ?? []}
                        uppfMap={uppfMap}
                        ekonomiMap={ekonomiMap}
                        enhetKlarMap={enhetKlarMap}
                      />
                      <OvergripandeKommentarKort
                        enhetId={eid}
                        enhetNamn={orgById.get(eid)?.namn ?? "—"}
                        ar={ar}
                        period={period}
                        falt="mal"
                        initial={row?.overgripande_kommentar ?? ""}
                        klarmarkeradAt={row?.overgripande_klarmarkerad_at ?? null}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </StegSektion>


          {/* Steg 2 — Ekonomi */}
          <div id="uppf-steg-2" className="scroll-mt-6" />
          <StegSektion
            nummer={2}
            totaltSteg={totaltSteg}
            titel="Kommentera ekonomin"
            underrubrik="Gör så här: skriv om utfall mot budget, prognos och avvikelser — och klarmarkera"
            ikon={<Wallet className="h-5 w-5" />}
            klara={
              egnaEkoUtanSamm.filter((eid) => !!ekonomiMap.get(eid)?.klarmarkerad_at).length +
              sammEnhetIds.filter(
                (eid) => !!enhetKlarMap.get(eid)?.overgripande_ekonomi_klarmarkerad_at,
              ).length
            }
            totalt={egnaEkoUtanSamm.length + sammEnhetIds.length}
            oppen={oppetSteg === 2}
            onToggle={() => toggleSteg(2)}
            gorSaHar={
              visaSamm
                ? [
                    "Läs underenheternas ekonomikommentarer — de ligger i läsläge här nedanför.",
                    "Skriv en samlad ekonomitext för hela enheten i rutan längst ned.",
                    "Vill du ha hjälp? Klicka på AI-knappen, läs förslaget och välj om det ska flyttas in i rutan.",
                    "Klicka Klarmarkera när texten är klar.",
                  ]
                : [
                    "Skriv hur ekonomin ser ut för perioden: utfall mot budget och prognos för året.",
                    "Förklara avvikelser — vad beror de på och vad gör ni åt dem?",
                    "Klicka Klarmarkera när kommentaren är klar.",
                  ]
            }
          >
            <div className="space-y-5">
              {egnaEkoUtanSamm.map((eid) => {
                const eko = ekonomiMap.get(eid);
                return (
                  <EkonomiKort
                    key={eid}
                    enhetId={eid}
                    enhetNamn={orgById.get(eid)?.namn ?? "—"}
                    ar={ar}
                    period={period}
                    initial={eko?.kommentar ?? ""}
                    klarmarkeradAt={eko?.klarmarkerad_at ?? null}
                  />
                );
              })}

              {underEkoEnhetIds.length > 0 && (
                <UnderenheterEkonomi
                  enhetIds={underEkoEnhetIds}
                  orgById={orgById}
                  ekonomiMap={ekonomiMap}
                  period={period}
                />
              )}

              {activeEnhetIds.length === 0 && (
                <Card className="col-span-2 border-dashed">
                  <CardContent className="p-8 text-center font-serif text-muted-foreground">
                    Inga enheter med mål i vald nivå — inget att kommentera ekonomi för.
                  </CardContent>
                </Card>
              )}
            </div>

            {visaSamm && (
              <div className="mt-8 space-y-5 border-t border-border/70 pt-6">
                {sammEnhetIds.map((eid) => {
                  const row = enhetKlarMap.get(eid);
                  return (
                    <div key={eid} className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-sans text-sm font-bold">
                          Sammanfattning av ekonomin · {orgById.get(eid)?.namn ?? "—"}
                        </span>
                        <span className="rounded-full bg-brand-red/15 px-2 py-0.5 font-sans text-[10px] font-bold text-brand-red">
                          OBLIGATORISK
                        </span>
                      </div>
                      <OvergripandeKommentarKort
                        enhetId={eid}
                        enhetNamn={orgById.get(eid)?.namn ?? "—"}
                        ar={ar}
                        period={period}
                        falt="ekonomi"
                        initial={row?.overgripande_ekonomi_kommentar ?? ""}
                        klarmarkeradAt={row?.overgripande_ekonomi_klarmarkerad_at ?? null}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </StegSektion>

          {/* Steg 3 — Skicka in */}
          <div id="uppf-steg-3" className="scroll-mt-6" />
          <EnhetKlarStrip
            activeEnhetIds={activeEnhetIds}
            orgById={orgById}
            visadeMal={visadeMal}
            uppfMap={uppfMap}
            ekonomiMap={ekonomiMap}
            enhetKlarMap={enhetKlarMap}
            period={period}
            ar={ar}
            totaltSteg={totaltSteg}
            oppen={oppetSteg === 3}
            onToggle={() => toggleSteg(3)}
          />
        </div>





      </PageContent>
    </>
  );
}

/* ── Överblick + AI ─────────────────────────────────────────────────── */

function OverblickPanel({
  rubrik,
  period,
  ar,
  visadeMal,
  uppfMap,
  ekonomier,
  orgById,
}: {
  rubrik: string;
  period: Period;
  ar: number;
  visadeMal: Verksamhetsmal[];
  uppfMap: Map<string, Uppfoljning>;
  ekonomier: Ekonomikommentar[];
  orgById: Map<string, Organisationsenhet>;
}) {
  const total = visadeMal.length;
  const counts = { gron: 0, gul: 0, rod: 0, ingen: 0 };
  let klarmarkerade = 0;
  for (const m of visadeMal) {
    const u = uppfMap.get(m.id);
    const s = u?.status ?? "ingen";
    counts[s] += 1;
    if (u?.klarmarkerad_at) klarmarkerade += 1;
  }
  const klarProcent = total === 0 ? 0 : Math.round((klarmarkerade / total) * 100);
  const uppfyllnadProcent = total === 0 ? 0 : Math.round((counts.gron / total) * 100);


  const [ai, setAi] = useState<AiSammanfattningResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const kortRubrik = `${rubrik} · ${PERIOD_LABEL[period]} ${ar}`;

  const genereraSammanfattning = async () => {
    if (total === 0 && ekonomier.length === 0) {
      toast.error("Inget att sammanfatta för vald nivå/period.");
      return;
    }
    setAiLoading(true);
    setAi(null);
    try {
      const rader: string[] = [];
      rader.push(`Måluppfyllnad: ${counts.gron} av ${total} uppnådda (${uppfyllnadProcent}%).`);
      rader.push(
        `Trafikljus — grön: ${counts.gron}, gul: ${counts.gul}, röd: ${counts.rod}, ej rapporterat: ${counts.ingen}.`,
      );
      rader.push("");
      rader.push("=== Verksamhetsmål ===");
      for (const m of visadeMal) {
        const u = uppfMap.get(m.id);
        const enhet = orgById.get(m.enhet_id)?.namn ?? "—";
        rader.push(
          `• [${TRAFIKLJUS_LABEL[u?.status ?? "ingen"]}] ${m.titel} (${enhet})` +
            (u?.kommentar ? `\n   Kommentar: ${u.kommentar}` : ""),
        );
      }
      if (ekonomier.length > 0) {
        rader.push("");
        rader.push("=== Ekonomikommentarer ===");
        for (const e of ekonomier) {
          if (!e.kommentar) continue;
          rader.push(`• ${orgById.get(e.enhet_id)?.namn ?? "—"}: ${e.kommentar}`);
        }
      }
      const result = await aiSammanfattaLage({
        data: { rubrik: kortRubrik, kontext: rader.join("\n") },
      });
      setAi(result);
    } catch (e) {
      toast.error("Kunde inte generera sammanfattning", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <Card className="border-brand-teal/30 bg-gradient-to-br from-white via-white to-brand-cream/40">
      <CardContent className="p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-hand text-lg text-brand-teal">Överblick</div>
            <h2 className="font-sans text-2xl font-bold">{rubrik}</h2>
            <div className="text-sm text-muted-foreground">
              {PERIOD_LABEL[period]} {ar}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatBox label="Klarmarkerade" value={`${klarmarkerade}/${total}`} accent="green">
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/5">
              <div
                className="h-full rounded-full bg-brand-green transition-all"
                style={{ width: `${klarProcent}%` }}
              />
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {klarProcent}% klara för perioden
            </div>
          </StatBox>
          <StatBox label="På väg mot mål" value={`${counts.gron}`} accent="green">
            <div className="mt-1 text-xs text-muted-foreground">
              {uppfyllnadProcent}% av totalt
            </div>
          </StatBox>
          <StatBox label="Osäkert läge" value={`${counts.gul}`} accent="yellow">
            <div className="mt-1 text-xs text-muted-foreground">Gula mål</div>
          </StatBox>
          <StatBox label="Riskerar att inte nås" value={`${counts.rod}`} accent="red">
            <div className="mt-1 text-xs text-muted-foreground">Röda mål</div>
          </StatBox>
          <StatBox label="Ej rapporterat" value={String(counts.ingen)} accent="muted" />
        </div>


        {ai && (
          <div className="mt-6 rounded-lg border border-brand-teal/30 bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-teal" />
              <div className="font-sans text-sm font-bold uppercase tracking-wide text-brand-teal">
                AI-sammanfattning
              </div>
            </div>
            <p className="font-serif text-base leading-relaxed">{ai.sammanfattning}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <AiLista rubrik="Styrkor" items={ai.styrkor} tone="green" />
              <AiLista rubrik="Risker" items={ai.risker} tone="red" />
              <AiLista rubrik="Rekommendationer" items={ai.rekommendationer} tone="teal" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatBox({
  label,
  value,
  accent,
  children,
}: {
  label: string;
  value: string;
  accent: "green" | "yellow" | "red" | "muted";
  children?: React.ReactNode;
}) {
  const color = {
    green: "text-brand-green",
    yellow: "text-yellow-600",
    red: "text-red-600",
    muted: "text-muted-foreground",
  }[accent];
  return (
    <div className="rounded-lg border border-border/60 bg-white p-4">
      <div className="text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className={"mt-1 font-sans text-3xl font-bold " + color}>{value}</div>
      {children}
    </div>
  );
}

function AiLista({
  rubrik,
  items,
  tone,
}: {
  rubrik: string;
  items: string[];
  tone: "green" | "red" | "teal";
}) {
  const color = { green: "text-brand-green", red: "text-red-600", teal: "text-brand-teal" }[tone];
  if (items.length === 0) return null;
  return (
    <div>
      <div className={"mb-1 font-sans text-xs font-bold uppercase tracking-wide " + color}>
        {rubrik}
      </div>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="font-serif text-sm leading-snug">
            • {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Underenheternas ekonomikommentarer (läsläge) ─────────────────────── */

function UnderenheterEkonomi({
  enhetIds,
  orgById,
  ekonomiMap,
  period,
}: {
  enhetIds: string[];
  orgById: Map<string, Organisationsenhet>;
  ekonomiMap: Map<string, Ekonomikommentar>;
  period: Period;
}) {
  const [oppna, setOppna] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOppna((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <section className="rounded-xl border border-border bg-muted/20">
      <header className="border-b border-border px-4 py-3">
        <h4 className="font-sans text-sm font-bold text-brand-ink">
          Vad underenheterna har skrivit om ekonomin
        </h4>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Läsläge — respektive enhetschef skriver sin egen kommentar. Använd texterna som
          underlag för din sammanfattning.
        </p>
      </header>
      <ul className="divide-y divide-border">
        {enhetIds.map((eid) => {
          const eko = ekonomiMap.get(eid);
          const open = oppna.has(eid);
          const harText = !!eko?.kommentar?.trim();
          return (
            <li key={eid}>
              <button
                type="button"
                onClick={() => toggle(eid)}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-muted/40"
              >
                {open ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className="font-sans text-sm font-semibold text-brand-ink">
                  {orgById.get(eid)?.namn ?? "—"}
                </span>
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 font-sans text-[10px] font-bold ${
                    eko?.klarmarkerad_at
                      ? "bg-brand-green/15 text-brand-green"
                      : harText
                        ? "bg-amber-500/15 text-amber-700"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {eko?.klarmarkerad_at ? "KLAR" : harText ? "PÅBÖRJAD" : "SAKNAS"}
                </span>
              </button>
              {open && (
                <div className="px-4 pb-4 pl-10">
                  {harText ? (
                    <RikTextVisning text={eko!.kommentar} className="text-sm" />
                  ) : (
                    <p className="font-serif text-sm italic text-muted-foreground">
                      Ingen ekonomikommentar för {period} ännu.
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ── Ekonomikort ─────────────────────────────────────────────────────── */

function EkonomiKort({
  enhetId,
  enhetNamn,
  ar,
  period,
  initial,
  klarmarkeradAt,
  rubrik,
  platshallare,
  utanKlar = false,
  utanRubrik = false,
  mall,
}: {
  enhetId: string;
  enhetNamn: string;
  ar: number;
  period: Period;
  initial: string;
  klarmarkeradAt: string | null;
  rubrik?: string;
  platshallare?: string;
  utanKlar?: boolean;
  utanRubrik?: boolean;
  mall?: string;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { kanRedigeraMal } = usePermissions();
  const canEdit = kanRedigeraMal(enhetId);
  const [value, setValue] = useState(initial);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setValue(initial);
    setDirty(false);
  }, [initial, enhetId, period, ar]);

  const isKlar = !!klarmarkeradAt;

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("ekonomikommentar").upsert(
        {
          enhet_id: enhetId,
          ar,
          period,
          kommentar: value,
          skapad_av: user?.id ?? null,
        },
        { onConflict: "enhet_id,period,ar" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(rubrik ? "Kommentaren är sparad" : "Ekonomikommentar sparad");
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["ekonomi", ar, period] });
    },
    onError: (e: Error) => toast.error("Kunde inte spara", { description: e.message }),
  });

  const toggleKlar = useMutation({
    mutationFn: async () => {
      const payload = isKlar
        ? { klarmarkerad_at: null, klarmarkerad_av: null }
        : { klarmarkerad_at: new Date().toISOString(), klarmarkerad_av: user?.id ?? null };
      const { error } = await supabase.from("ekonomikommentar").upsert(
        {
          enhet_id: enhetId,
          ar,
          period,
          kommentar: value,
          skapad_av: user?.id ?? null,
          ...payload,
        },
        { onConflict: "enhet_id,period,ar" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(isKlar ? "Klarmarkering borttagen" : "Ekonomikommentaren klar!");
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["ekonomi", ar, period] });
    },
    onError: (e: Error) => toast.error("Kunde inte uppdatera", { description: e.message }),
  });

  const harText = value.trim().length > 0;
  const kanKlarmarkera = harText;

  return (
    <div className="space-y-2">
        {canEdit && mall && !harText && (
          <button
            type="button"
            onClick={() => { setValue(mall); setDirty(true); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-brand-teal/40 bg-brand-teal/5 px-3 py-1.5 font-sans text-sm font-semibold text-brand-teal hover:bg-brand-teal/10"
          >
            <ListChecks className="h-4 w-4" /> Fyll i med stödrubrikerna
          </button>
        )}
        <div className={utanRubrik ? "hidden" : "flex flex-wrap items-center justify-between gap-2"}>
          <div className="flex items-center gap-2 font-sans text-base font-bold text-brand-burgundy">
            <Wallet className="h-4 w-4" />
            {rubrik ?? `Ekonomikommentar ${period}`} · {enhetNamn}
            {!canEdit && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
            {isKlar && (
              <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-sans font-bold text-brand-green">
                KLAR
              </span>
            )}
          </div>
        </div>
        <RichText
          value={value}
          onChange={(e) => { setValue(e.target.value); setDirty(true); }}
          placeholder={
            canEdit
              ? platshallare ?? `Kommentera ekonomin för ${period} — utfall vs budget, prognos, avvikelser…`
              : "Ingen kommentar registrerad."
          }
          rows={10}
          className="min-h-[220px] resize-y bg-white leading-relaxed"
          readOnly={!canEdit}
          disabled={!canEdit && !value}
        />
        {canEdit && (
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => save.mutate()}
              disabled={!dirty || save.isPending}
            >
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {dirty ? "Spara" : "Sparat"}
            </Button>
            {!utanKlar && <Button
              size="sm"
              onClick={() => toggleKlar.mutate()}
              disabled={(!isKlar && !kanKlarmarkera) || toggleKlar.isPending}
              variant={isKlar ? "outline" : "default"}
              className={isKlar ? "" : "bg-brand-green hover:bg-brand-green/90"}
              title={
                isKlar
                  ? "Ångra klarmarkering"
                  : kanKlarmarkera
                    ? "Klarmarkera att ekonomikommentaren är klar för perioden"
                    : "Skriv en ekonomikommentar först"
              }
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              {isKlar ? "Ångra klarmarkering" : "Klarmarkera kommentaren"}
            </Button>}
          </div>
        )}
        {!canEdit && (
          <div className="mt-2 text-xs italic text-muted-foreground">
            Läsläge — du har inte redigeringsbehörighet för denna enhet.
          </div>
        )}
    </div>
  );
}



/* ── Enhet klarmarkeringsstrip ────────────────────────────────────────── */

function EnhetKlarStrip({
  activeEnhetIds,
  orgById,
  visadeMal,
  uppfMap,
  ekonomiMap,
  enhetKlarMap,
  period,
  ar,
  totaltSteg = 3,
  oppen,
  onToggle,
}: {
  activeEnhetIds: string[];
  orgById: Map<string, Organisationsenhet>;
  visadeMal: Verksamhetsmal[];
  uppfMap: Map<string, Uppfoljning>;
  ekonomiMap: Map<string, Ekonomikommentar>;
  enhetKlarMap: Map<string, EnhetUppfoljning>;
  period: Period;
  ar: number;
  totaltSteg?: number;
  oppen: boolean;
  onToggle: () => void;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { arEnhetschef } = usePermissions();

  // Enheter som har underenheter måste sammanfatta helheten; övriga är det frivilligt för.
  const harUnderenheter = useMemo(() => {
    const s = new Set<string>();
    for (const o of orgById.values()) if (o.parent_id) s.add(o.parent_id);
    return s;
  }, [orgById]);

  const [showCelebration, setShowCelebration] = useState(false);
  const [oppnaIgen, setOppnaIgen] = useState<{ enhetId: string; namn: string } | null>(null);

  const periodKort: Record<Period, string> = {
    Budget: "Planera verksamheten",
    T1: "Prognos T1",
    T2: "Prognos T2",
    T3: "Prognos T3",
    Bokslut: "Bokslut",
    Helar: "Helår",
  };
  const periodEtikett = periodKort[period];

  const skickaIn = useMutation({
    mutationFn: async ({ enhetId, redanKlar }: { enhetId: string; redanKlar: boolean; namn: string }) => {
      if (redanKlar) {
        await unmarkEnhetKlar(enhetId, period, ar);
      } else {
        await markEnhetKlar(enhetId, period, ar, user?.id ?? null);
      }
    },
    onSuccess: (_data, vars) => {
      if (vars.redanKlar) {
        toast.success(`Inlämningen för ${vars.namn} är öppnad igen`);
      } else {
        const sistaEnheten = activeEnhetIds.every(
          (eid) => eid === vars.enhetId || !!enhetKlarMap.get(eid)?.inskickad_at,
        );
        toast.success(`${vars.namn} är inskickad för ${periodEtikett}`);
        if (sistaEnheten) {
          setShowCelebration(true);
          window.setTimeout(() => setShowCelebration(false), 3200);
        }
      }
      qc.invalidateQueries({ queryKey: ["enhet-uppf", ar, period] });
    },
    onError: (e: Error) => toast.error("Kunde inte uppdatera", { description: e.message }),
  });

  if (activeEnhetIds.length === 0) {
    return (
      <StegSektion
        nummer={3}
        totaltSteg={totaltSteg}
        titel={`Skicka in ${periodEtikett}`}
        underrubrik="Det saknas mål i vald enhet och dess underenheter. Därför går det inte att skicka in ännu."
        ikon={<PackageCheck className="h-5 w-5" />}
        klara={0}
        totalt={0}
        oppen={oppen}
        onToggle={onToggle}
      >
        <p className="font-serif text-base text-muted-foreground">
          Det finns inga mål att följa upp för {ar} i vald enhet eller dess underenheter.
          Registrera mål i Planera verksamheten, eller välj en enhet som har mål under Vy för.
          När målen och ekonomikommentaren är klarmarkerade kan du skicka in uppföljningen här.
        </p>
      </StegSektion>
    );
  }

  // Räkna om något är redo eller redan inskickat för att välja rubrik
  const anyReady = activeEnhetIds.some((eid) => {
    const enhetMal = visadeMal.filter((m) => m.enhet_id === eid);
    const totalt = enhetMal.length;
    const klara = enhetMal.filter((m) => !!m.avslutad_at || !!uppfMap.get(m.id)?.klarmarkerad_at).length;
    const row = enhetKlarMap.get(eid);
    const kravs = harUnderenheter.has(eid);
    const ekoKlar = kravs
      ? !!row?.overgripande_ekonomi_klarmarkerad_at
      : !!ekonomiMap.get(eid)?.klarmarkerad_at;
    const reflKlar = !kravs || !!row?.overgripande_klarmarkerad_at;
    return totalt > 0 && klara === totalt && ekoKlar && reflKlar && !row?.inskickad_at;
  });
  const allDone = activeEnhetIds.every((eid) => !!enhetKlarMap.get(eid)?.inskickad_at);

  const undertext = allDone
    ? `${periodEtikett} ${ar} är inskickad.`
    : anyReady
      ? `Både målen och ekonomin är klara — dags att skicka in ${periodEtikett} ${ar}.`
      : `När alla mål och ekonomikommentaren är klarmarkerade låses knappen upp här nedan.`;

  return (
    <>
    {showCelebration && (
      <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
        {/* Konfetti-emojis som faller */}
        {["🎉","🎊","🥳","✨","🎈","⭐","🎉","🎊","🥳","✨","🎈","⭐","🎉","🎊","🥳","✨"].map((e, i) => (
          <span
            key={i}
            className="absolute text-4xl"
            style={{
              left: `${(i * 6.25) % 100}%`,
              top: "-10%",
              animation: `confetti-fall ${2 + (i % 5) * 0.3}s ease-in ${(i % 8) * 0.1}s forwards`,
            }}
          >
            {e}
          </span>
        ))}
        <div className="animate-in zoom-in-50 duration-500 rounded-3xl bg-white/95 px-12 py-10 text-center shadow-2xl ring-4 ring-brand-green/40">
          <div className="mb-3 text-7xl">🎉</div>
          <div className="font-sans text-5xl font-black text-brand-green drop-shadow-sm">
            INSKICKAD!
          </div>
          <div className="mt-3 font-serif text-2xl italic text-foreground/80">
            Snyggt jobbat med {periodEtikett}!
          </div>
        </div>
        <style>{`
          @keyframes confetti-fall {
            0% { transform: translateY(0) rotate(0deg); opacity: 1; }
            100% { transform: translateY(120vh) rotate(720deg); opacity: 0.3; }
          }
        `}</style>
      </div>
    )}
    <StegSektion
      nummer={3}
      totaltSteg={totaltSteg}
      titel={`Skicka in ${periodEtikett}`}
      underrubrik={undertext}
      ikon={<PackageCheck className="h-5 w-5" />}
      klara={activeEnhetIds.filter((eid) => !!enhetKlarMap.get(eid)?.inskickad_at).length}
      totalt={activeEnhetIds.length}
      oppen={oppen}
      onToggle={onToggle}
      gorSaHar={[
        "Kontrollera att enheten visar REDO – då är alla mål och ekonomin klarmarkerade.",
        `Tryck på Skicka in ${periodEtikett}. Då är perioden inlämnad för enheten.`,
      ]}
    >
      <div>


        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="flex-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">

          {activeEnhetIds.map((eid) => {
            const enhet = orgById.get(eid);
            const enhetMal = visadeMal.filter((m) => m.enhet_id === eid);
            const totalt = enhetMal.length;
            const klara = enhetMal.filter((m) => !!m.avslutad_at || !!uppfMap.get(m.id)?.klarmarkerad_at).length;
            const eko = ekonomiMap.get(eid);
            const ekoIfylld = (eko?.kommentar ?? "").trim().length > 0;
            const enhetUppfRow = enhetKlarMap.get(eid);
            const inskickad = !!enhetUppfRow?.inskickad_at;
            const reflKlar = !!enhetUppfRow?.overgripande_klarmarkerad_at;
            const reflFinns = (enhetUppfRow?.overgripande_kommentar ?? "").trim().length > 0;
            const reflEkoKlar = !!enhetUppfRow?.overgripande_ekonomi_klarmarkerad_at;
            const reflEkoFinns =
              (enhetUppfRow?.overgripande_ekonomi_kommentar ?? "").trim().length > 0;
            const reflKravs = harUnderenheter.has(eid);
            const ekoKlar = reflKravs ? reflEkoKlar : !!eko?.klarmarkerad_at;
            const kanSkicka =
              totalt > 0 && klara === totalt && ekoKlar && (!reflKravs || reflKlar);
            const canEdit = arEnhetschef(eid);
            const procent = totalt === 0 ? 0 : Math.round((klara / totalt) * 100);

            const saknas: string[] = [];
            if (totalt === 0) saknas.push("inga mål finns");
            if (totalt > 0 && klara < totalt) saknas.push(`${totalt - klara} mål kvar att klarmarkera`);
            if (!reflKravs && !ekoKlar)
              saknas.push(ekoIfylld ? "ekonomikommentaren ej klarmarkerad" : "ekonomikommentar saknas");
            if (reflKravs && !reflKlar)
              saknas.push(
                reflFinns
                  ? "sammanfattning mål ej klarmarkerad"
                  : "sammanfattning mål saknas (enheten har underenheter)",
              );
            if (reflKravs && !reflEkoKlar)
              saknas.push(
                reflEkoFinns
                  ? "sammanfattning ekonomi ej klarmarkerad"
                  : "sammanfattning ekonomi saknas (enheten har underenheter)",
              );


            return (
              <div
                key={eid}
                className={
                  "flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm transition-colors " +
                  (inskickad ? "bg-brand-green/5" : kanSkicka ? "bg-brand-teal/5" : "")
                }
                title={!inskickad && saknas.length > 0 ? `Kvar: ${saknas.join(", ")}` : undefined}
              >
                <span
                  className={
                    "h-2 w-2 shrink-0 rounded-full " +
                    (inskickad ? "bg-brand-green" : kanSkicka ? "bg-brand-teal" : "bg-muted-foreground/40")
                  }
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate font-sans font-semibold">
                  {enhet?.namn ?? "—"}
                </span>

                <span className="shrink-0 text-xs text-muted-foreground">
                  {klara}/{totalt} mål · Ekonomi {ekoKlar ? "✓" : "—"}
                </span>

                <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-black/5 sm:block">
                  <span
                    className={
                      "block h-full rounded-full transition-all " +
                      (inskickad ? "bg-brand-green" : kanSkicka ? "bg-brand-teal" : "bg-muted-foreground/30")
                    }
                    style={{ width: `${procent}%` }}
                  />
                </span>

                <span
                  className={
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-sans font-bold " +
                    (inskickad
                      ? "bg-brand-green/20 text-brand-green"
                      : kanSkicka
                        ? "bg-brand-teal/20 text-brand-teal"
                        : "bg-muted text-muted-foreground")
                  }
                >
                  {inskickad
                    ? `INSKICKAD ${new Date(enhetUppfRow!.inskickad_at!).toLocaleDateString("sv-SE")}`
                    : kanSkicka
                      ? "REDO"
                      : "LÅST"}
                </span>

                {!inskickad && !kanSkicka && saknas.length > 0 && (
                  <span className="w-full truncate text-[11px] text-muted-foreground sm:w-auto sm:max-w-[16rem]">
                    Kvar: {saknas.join(", ")}
                  </span>
                )}

                {canEdit ? (
                  inskickad ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-xs"
                      onClick={() => setOppnaIgen({ enhetId: eid, namn: enhet?.namn ?? "enheten" })}
                      disabled={skickaIn.isPending}
                    >
                      Öppna inlämningen igen
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className={
                        "h-7 shrink-0 px-2 text-xs " +
                        (kanSkicka
                          ? "bg-brand-teal text-white hover:bg-brand-teal/90"
                          : "bg-muted text-muted-foreground")
                      }
                      onClick={() =>
                        skickaIn.mutate({ enhetId: eid, redanKlar: false, namn: enhet?.namn ?? "Enheten" })
                      }
                      disabled={!kanSkicka || skickaIn.isPending}
                      title={
                        kanSkicka
                          ? `Skicka in ${periodEtikett} för enheten`
                          : "Klarmarkera alla mål och ekonomikommentaren först"
                      }
                    >
                      <Send className="mr-1 h-3.5 w-3.5" />
                      Skicka in {periodEtikett}
                    </Button>
                  )
                ) : (
                  !inskickad && (
                    <span className="shrink-0 text-[11px] italic text-muted-foreground">
                      Endast enhetschefen
                    </span>
                  )
                )}
              </div>
            );
          })}
          </div>
        </div>
      </div>
      <AlertDialog open={!!oppnaIgen} onOpenChange={(o) => !o && setOppnaIgen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Öppna inlämningen igen?</AlertDialogTitle>
            <AlertDialogDescription>
              Inlämningen för {oppnaIgen?.namn} öppnas igen och måste skickas in på nytt. Fortsätt?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (oppnaIgen)
                  skickaIn.mutate({ enhetId: oppnaIgen.enhetId, redanKlar: true, namn: oppnaIgen.namn });
                setOppnaIgen(null);
              }}
            >
              Öppna igen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </StegSektion>
    </>
  );
}

/* ── Övergripande kommentar (per enhet) ─────────────────────────────── */

function OvergripandeKommentarKort({
  enhetId,
  enhetNamn,
  ar,
  period,
  initial,
  klarmarkeradAt,
  falt = "mal",
}: {
  enhetId: string;
  enhetNamn: string;
  ar: number;
  period: Period;
  initial: string;
  klarmarkeradAt: string | null;
  falt?: "mal" | "ekonomi";
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { kanRedigeraMal } = usePermissions();
  const canEdit = kanRedigeraMal(enhetId);
  const arEkonomi = falt === "ekonomi";

  const [text, setText] = useState(initial);
  const [aiLoading, setAiLoading] = useState(false);
  const [forslag, setForslag] = useState<string | null>(null);

  useEffect(() => {
    setText(initial);
  }, [initial, enhetId, period, ar]);

  const dirty = text !== initial;
  const isKlar = !!klarmarkeradAt;
  const harText = text.trim().length > 0;

  const spara = useMutation({
    mutationFn: () => saveOvergripandeKommentar(enhetId, period, ar, text, falt),
    onSuccess: () => {
      toast.success("Sparat");
      qc.invalidateQueries({ queryKey: ["enhet-uppf", ar, period] });
    },
    onError: (e: Error) => toast.error("Kunde inte spara", { description: e.message }),
  });

  const klarmark = useMutation({
    mutationFn: async () => {
      if (isKlar) {
        await unmarkOvergripandeKlar(enhetId, period, ar, falt);
      } else {
        await markOvergripandeKlar(enhetId, period, ar, user?.id ?? null, text, falt);
      }
    },
    onSuccess: () => {
      toast.success(isKlar ? "Klarmarkering hävd" : "Klarmarkerad");
      qc.invalidateQueries({ queryKey: ["enhet-uppf", ar, period] });
    },
    onError: (e: Error) => toast.error("Kunde inte uppdatera", { description: e.message }),
  });

  const foreslå = async () => {
    setAiLoading(true);
    try {
      const res = await aiFoereslaOvergripande({ data: { enhetId, period, ar, falt } });
      setForslag(res.text);
    } catch (e) {
      toast.error("Rodret kunde inte hjälpa till", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <Card
      className={
        "border-2 " +
        (isKlar
          ? "border-brand-green/40 bg-brand-green/5"
          : arEkonomi
            ? "border-brand-burgundy/25"
            : "border-brand-teal/20")
      }
    >
      <CardContent className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {arEkonomi ? (
              <Wallet className="h-4 w-4 text-brand-burgundy" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-brand-teal" />
            )}
            <span className="font-sans text-sm font-bold">
              {arEkonomi ? "Sammanfattning ekonomi" : "Sammanfattning mål"}
            </span>
            <span className="text-xs text-muted-foreground">· {enhetNamn}</span>
            {isKlar && (
              <span className="rounded-full bg-brand-green/20 px-2 py-0.5 text-[10px] font-sans font-bold text-brand-green">
                KLAR
              </span>
            )}
          </div>
          {canEdit && (
            <Button
              size="sm"
              onClick={foreslå}
              disabled={aiLoading || isKlar}
              className={
                arEkonomi
                  ? "bg-brand-burgundy text-white hover:bg-brand-burgundy/90"
                  : "bg-brand-teal text-white hover:bg-brand-teal/90"
              }
              title={
                arEkonomi
                  ? "AI:n läser ekonomikommentarerna (även underenheternas) och skriver ett utkast till sammanfattning som du kan ändra."
                  : "AI:n läser målkommentarerna (även underenheternas) och skriver ett utkast till sammanfattning som du kan ändra."
              }
            >
              {aiLoading ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              )}
              {aiLoading
                ? "AI skriver…"
                : arEkonomi
                  ? "Låt AI sammanfatta ekonomin"
                  : "Låt AI sammanfatta målen"}
            </Button>
          )}
        </div>

        {canEdit && !isKlar && (
          <p className="mb-2 text-xs text-muted-foreground">
            Tips: klicka på knappen så skriver AI:n ett färdigt utkast utifrån{" "}
            {arEkonomi ? "ekonomikommentarerna" : "målkommentarerna"} — du kan ändra texten
            efteråt innan du sparar.
          </p>
        )}


        <RichText
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            arEkonomi
              ? "Sammanfatta ekonomin för hela enheten: utfall mot budget, prognos, avvikelser och åtgärder — inklusive underenheternas läge."
              : "Sammanfatta måluppfyllelsen för hela enheten: läget i målen, utmaningar och det som sticker ut — inklusive underenheternas rapportering."
          }
          rows={6}
          disabled={!canEdit || isKlar}
          className="font-serif"
        />

        {canEdit && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => spara.mutate()}
              disabled={!dirty || spara.isPending || isKlar}
            >
              <Save className="mr-1.5 h-3.5 w-3.5" />
              Spara
            </Button>
            <Button
              size="sm"
              onClick={() => klarmark.mutate()}
              disabled={klarmark.isPending || (!isKlar && !harText)}
              className={isKlar ? "" : "bg-brand-green hover:bg-brand-green/90 text-white"}
              variant={isKlar ? "outline" : "default"}
              title={
                isKlar
                  ? "Ångra klarmarkering"
                  : harText
                    ? "Klarmarkera den övergripande kommentaren"
                    : "Skriv en kommentar först"
              }
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              {isKlar ? "Klar — ångra" : "Klarmarkera"}
            </Button>
          </div>
        )}

        {forslag !== null && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
            <div className="max-h-[80vh] w-full max-w-2xl overflow-auto rounded-xl border bg-card p-5 shadow-2xl">
              <div className="mb-2 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-teal" />
                <h4 className="font-sans text-base font-bold">
                  AI:s förslag på {arEkonomi ? "ekonomisammanfattning" : "målsammanfattning"}
                </h4>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                Förslaget bygger på {arEkonomi ? "ekonomikommentarerna" : "målkommentarerna"} från
                underenheterna. Vill du flytta in texten i kommentarsrutan? Du kan redigera den
                efteråt.
              </p>
              <div className="mb-4 rounded-lg border bg-muted/30 p-3">
                <RikTextVisning text={forslag} className="font-serif text-sm" />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setForslag(null)}>
                  Avbryt
                </Button>
                <Button
                  size="sm"
                  className="bg-brand-teal text-white hover:bg-brand-teal/90"
                  onClick={() => {
                    setText(forslag);
                    setForslag(null);
                    toast.success("Texten flyttades in i kommentarsrutan", {
                      description: "Läs igenom, ändra vid behov och spara.",
                    });
                  }}
                >
                  Använd texten
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}



/* ── Målkort ─────────────────────────────────────────────────────────── */

function MalKort({
  mal,
  enhetNamn,
  ar,
  period,
  initialStatus,
  initialKommentar,
  klarmarkeradAt,
}: {
  mal: Verksamhetsmal;
  enhetNamn: string;
  ar: number;
  period: Period;
  initialStatus: Trafikljus;
  initialKommentar: string;
  klarmarkeradAt: string | null;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { kanRedigeraMal } = usePermissions();
  const canEdit = kanRedigeraMal(mal.enhet_id);
  const [open, setOpen] = useState(false);
  const [detaljer, setDetaljer] = useState(false);
  const [status, setStatus] = useState<Trafikljus>(initialStatus);
  const [kommentar, setKommentar] = useState(initialKommentar);
  const [dirty, setDirty] = useState(false);

  const aktQ = useQuery({
    queryKey: ["aktivitet-batch", mal.id],
    queryFn: () => fetchAktiviteterForMalIds([mal.id]),
    enabled: open && detaljer,
  });
  const antalAkt = (aktQ.data ?? []).length;
  const klaraAkt = (aktQ.data ?? []).filter((a) => a.status === "klar").length;


  useEffect(() => {
    setStatus(initialStatus);
    setKommentar(initialKommentar);
    setDirty(false);
  }, [initialStatus, initialKommentar, mal.id, period, ar]);



  const upsert = async (
    nyStatus: Trafikljus,
    nyKommentar: string,
    klarToggle: boolean | null = null,
  ) => {
    const payload = {
      mal_id: mal.id,
      ar,
      period,
      status: nyStatus,
      kommentar: nyKommentar || null,
      skapad_av: user?.id ?? null,
      ...(klarToggle === true
        ? { klarmarkerad_at: new Date().toISOString(), klarmarkerad_av: user?.id ?? null }
        : klarToggle === false
          ? { klarmarkerad_at: null, klarmarkerad_av: null }
          : {}),
    };
    const { error } = await supabase
      .from("uppfoljning")
      .upsert(payload, { onConflict: "mal_id,period,ar" });

    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["uppf", ar, period] });
  };

  const spara = useMutation({
    mutationFn: () => upsert(status, kommentar),
    onSuccess: () => {
      toast.success("Uppföljning sparad");
      setDirty(false);
    },
    onError: (e: Error) => toast.error("Kunde inte spara", { description: e.message }),
  });

  const setStatusOchSpara = async (nyStatus: Trafikljus) => {
    if (!canEdit) return;
    setStatus(nyStatus);
    try {
      await upsert(nyStatus, kommentar);
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : "" });
    }
  };

  const isKlarmarkerad = !!klarmarkeradAt;
  const harTrafikljus = status !== "ingen";
  const harKommentar = kommentar.trim().length > 0;
  const kanKlarmarkera = harTrafikljus && harKommentar;

  const toggleKlarmarkering = async () => {
    if (!canEdit) return;
    if (!isKlarmarkerad && !kanKlarmarkera) {
      toast.error("Kan inte klarmarkera än", {
        description: "Sätt trafikljus och skriv en kommentar först.",
      });

      setOpen(true);
      return;
    }
    try {
      await upsert(status, kommentar, !isKlarmarkerad);
      toast.success(isKlarmarkerad ? "Klarmarkering borttagen" : "Kommentaren klar!");
    } catch (e) {
      toast.error("Kunde inte uppdatera", { description: e instanceof Error ? e.message : "" });
    }
  };

  return (
    <Card
      className={
        "border-border/70 transition-shadow " +
        (isKlarmarkerad ? "ring-1 ring-brand-green/40 bg-brand-green/[0.03]" : "")
      }
    >
      <CardContent className="p-0">
        <div className="flex items-center gap-3 p-4">
          <button
            onClick={toggleKlarmarkering}
            disabled={!canEdit}
            title={
              canEdit
                ? isKlarmarkerad
                  ? "Ångra klarmarkering av kommentaren"
                  : kanKlarmarkera
                    ? "Klarmarkera att din kommentar är klar för perioden (avslutar INTE målet)"
                    : "Sätt trafikljus + skriv kommentar först"
                : "Läsläge"
            }
            className={
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all " +
              (isKlarmarkerad
                ? "border-brand-green bg-brand-green text-white shadow-sm"
                : kanKlarmarkera
                  ? "border-brand-green/60 bg-white text-brand-green/50 hover:bg-brand-green/10"
                  : "border-border bg-white text-transparent") +
              (canEdit ? "" : " opacity-70 cursor-not-allowed")
            }
          >
            <CheckCircle2 className="h-5 w-5" strokeWidth={2.5} />
          </button>

          {/* div i stället för button: en stängd period låser formulärfälten, men målet ska ändå gå att fälla ut och läsa. */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setOpen((v) => !v)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
            className="flex flex-1 cursor-pointer items-center gap-3 text-left"
          >
            <div className="flex-1 min-w-0">
              <div
                className={
                  "font-sans text-base font-bold flex items-center gap-2 " +
                  (isKlarmarkerad ? "text-brand-green" : "")
                }
              >
                {mal.titel}
                {!canEdit && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span>{enhetNamn}</span>
                {mal.agare && <span>· {mal.agare}</span>}
                <Link
                  to="/mal/$malId"
                  params={{ malId: mal.id }}
                  className="ml-auto inline-flex items-center gap-0.5 font-sans font-semibold text-brand-teal hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  Öppna målet <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
            {open ? (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            )}
          </div>

          {!open && status !== "ingen" && (
            <span className="hidden shrink-0 sm:block" title={TRAFIKLJUS_LABEL[status]}>
              <TrafikljusDot status={status} />
            </span>
          )}

        </div>



        {open && (
          <div className="border-t border-border p-4 pt-3">
            {/* Målets beskrivning + aktiviteter (utfällbart) */}
            <div className="mb-3 rounded-lg border border-border bg-muted/20">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setDetaljer((v) => !v)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetaljer((v) => !v); } }}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left"
              >
                {detaljer ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Målbeskrivning och aktiviteter
                </span>
                {antalAkt > 0 && (
                  <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    {klaraAkt}/{antalAkt} aktiviteter klara
                  </span>
                )}
              </div>
              {detaljer && (
                <div className="space-y-3 border-t border-border/70 px-3 py-3">
                  <div>
                    <div className="font-sans text-xs font-semibold text-muted-foreground">
                      Beskrivning
                    </div>
                    {mal.beskrivning ? (
                      <RikTextVisning
                        text={mal.beskrivning}
                        className="mt-1 font-serif text-sm leading-relaxed"

                      />
                    ) : (
                      <p className="mt-1 font-serif text-sm italic text-muted-foreground">
                        Ingen beskrivning registrerad.
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="font-sans text-xs font-semibold text-muted-foreground">
                      Aktiviteter
                    </div>
                    {aktQ.isLoading ? (
                      <p className="mt-1 text-sm text-muted-foreground">Hämtar aktiviteter…</p>
                    ) : antalAkt === 0 ? (
                      <p className="mt-1 font-serif text-sm italic text-muted-foreground">
                        Inga aktiviteter registrerade.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1.5">
                        {(aktQ.data ?? []).map((a) => (
                          <li
                            key={a.id}
                            className="flex items-start gap-2 rounded-md border border-border bg-card px-2.5 py-1.5"
                          >
                            {a.status === "klar" ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" />
                            ) : (
                              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-sans text-sm font-semibold">{a.titel}</div>
                              {a.beskrivning && (
                                <p className="whitespace-pre-line font-serif text-xs text-muted-foreground">
                                  {rikTextTillPlain(a.beskrivning)}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              {AKTIVITET_LABEL[a.status]}
                              {a.deadline ? ` · ${a.deadline}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>


            <div
              className={
                "mb-3 rounded-lg border p-3 " +
                (harTrafikljus
                  ? "border-border bg-muted/30"
                  : "border-amber-400 bg-amber-50")
              }
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Steg 1 · Sätt status för {period}
                </span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                  Obligatoriskt · klicka i ett alternativ
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {(["gron", "gul", "rod"] as Trafikljus[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={status === s}
                    onClick={() => setStatusOchSpara(s)}
                    disabled={!canEdit}
                    className={
                      "flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-all " +
                      (status === s
                        ? "border-brand-ink bg-white shadow-md ring-2 ring-brand-ink/20"
                        : "border-dashed border-muted-foreground/50 bg-white hover:border-brand-ink/60 hover:shadow-sm hover:-translate-y-0.5") +
                      (canEdit ? " cursor-pointer" : " cursor-not-allowed opacity-60")
                    }
                  >
                    <TrafikljusDot status={s} />
                    {TRAFIKLJUS_LABEL[s]}
                    {status === s && <CheckCircle2 className="h-4 w-4 text-brand-ink" />}
                  </button>
                ))}
              </div>
              {!harTrafikljus && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Klicka på ett av alternativen ovan. Det måste du göra innan du kan klarmarkera kommentaren.
                </p>
              )}

            </div>

            <label className="mb-1 block font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Steg 2 · Kommentar för {period}
            </label>
            <RichText
              value={kommentar}
              onChange={(e) => { setKommentar(e.target.value); setDirty(true); }}
              placeholder={canEdit ? `Hur går det med målet just nu? Skriv en kommentar för ${period}…` : "Ingen kommentar registrerad."}
              rows={8}
              className="min-h-[180px] leading-relaxed"
              readOnly={!canEdit}
            />

            {canEdit ? (
              <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant={dirty ? "default" : "outline"}
                  onClick={() => spara.mutate()}
                  disabled={!dirty || spara.isPending}
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  {dirty ? "Spara kommentar" : "Sparat"}
                </Button>
                <Button
                  size="sm"
                  onClick={toggleKlarmarkering}
                  disabled={!isKlarmarkerad && !kanKlarmarkera}
                  variant={isKlarmarkerad ? "outline" : "default"}
                  className={isKlarmarkerad ? "" : "bg-brand-green hover:bg-brand-green/90"}
                >
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  {isKlarmarkerad ? "Ångra klarmarkering" : "Klarmarkera kommentaren"}
                </Button>
              </div>
            ) : (
              <div className="mt-2 text-xs italic text-muted-foreground">
                Läsläge — du har inte redigeringsbehörighet för denna enhet.
              </div>
            )}

            <div className="mt-4 rounded-md border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <b className="text-foreground">Aktiviteter och avslut</b> hanteras på{" "}
              <Link
                to="/mal/$malId"
                params={{ malId: mal.id }}
                className="font-semibold text-brand-teal hover:underline"
              >
                målets egen sida
              </Link>
              . Här på uppföljningen kommenterar du bara läget för {period}.
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Låst målkort när målet är avslutat ─────────────────────────────── */

function MalKortAvslutat({
  mal,
  enhetNamn,
}: {
  mal: Verksamhetsmal;
  enhetNamn: string;
}) {
  return (
    <Card className="border-brand-green/50 bg-brand-green/[0.05]">
      <CardContent className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Flag className="mt-0.5 h-6 w-6 text-brand-green" />
            <div>
              <div className="flex items-center gap-2">
                <div className="font-sans text-base font-bold text-brand-green">
                  {mal.titel}
                </div>
                <span className="rounded-full bg-brand-green/20 px-2 py-0.5 text-[10px] font-sans font-bold uppercase tracking-wide text-brand-green">
                  Målet är avslutat
                </span>
                {mal.avslutad_utfall && (
                  <span className="rounded-full border border-brand-green/40 bg-white px-2 py-0.5 text-[10px] font-sans font-bold text-brand-green">
                    {AVSLUTAD_UTFALL_LABEL[mal.avslutad_utfall]}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {enhetNamn}
                {mal.avslutad_at &&
                  ` · Avslutat ${new Date(mal.avslutad_at).toLocaleDateString("sv-SE")}`}
              </div>
              {mal.avslutad_kommentar && (
                <p className="mt-2 font-serif text-sm text-brand-ink/80">
                  {mal.avslutad_kommentar}
                </p>
              )}
              <p className="mt-2 text-xs italic text-muted-foreground">
                Målet räknas som klart för perioden — ingen kommentar behövs.
              </p>
            </div>
          </div>
          <Link
            to="/mal/$malId"
            params={{ malId: mal.id }}
            className="inline-flex items-center gap-1 rounded-md border border-brand-green/40 bg-white px-3 py-1.5 text-xs font-sans font-semibold text-brand-green hover:bg-brand-green/10"
          >
            Öppna målet <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Stor periodväljare (T1/T2/T3/Bokslut) ──────────────────────────── */

function BigPeriodSelector() {
  const { period, ar, setPeriod, setAr } = usePeriod();
  const perioder: Period[] = ["Budget", "T1", "T2", "T3", "Bokslut"];
  return (
    <div className="mb-6 rounded-2xl border-2 border-brand-teal/30 bg-gradient-to-br from-white to-brand-cream/40 p-4 md:p-5">
      <div className="mb-3 flex items-center gap-2">
        <div className="font-hand text-xl text-brand-teal">Vilken period jobbar du med?</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {perioder.map((p) => (
          <PeriodKnapp key={p} p={p} ar={ar} active={period === p} onClick={() => setPeriod(p)} />
        ))}
        <PeriodOppenKnapp ar={ar} period={period} etikett={`${PERIOD_LABEL[period]} ${ar}`} />
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
            År
          </span>
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="w-[110px] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}


/* ── Löpande uppföljning (Box 1) ────────────────────────────────────── */


function LopandeUppfoljning({ onBack }: { onBack: () => void }) {
  const { period, ar } = usePeriod();
  const [scopeId, setScopeId] = useEnhetScopeId();

  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const malQ = useQuery({ queryKey: ["mal", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const affQ = useQuery({ queryKey: ["affarsplansmal", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const omrQ = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const uppfQ = useQuery({
    queryKey: ["uppf", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });

  const orgs = orgsQ.data ?? [];
  const orgById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);
  const uppfMap = useMemo(
    () => new Map((uppfQ.data ?? []).map((u) => [u.mal_id, u])),
    [uppfQ.data],
  );

  const scopeIds = useMemo(() => {
    if (scopeId === KONCERN_VALUE) return new Set(orgs.map((o) => o.id));
    return descendantsOf(scopeId, orgs);
  }, [scopeId, orgs]);

  const visadeMal = useMemo(
    () => (malQ.data ?? []).filter((m) => scopeIds.has(m.enhet_id)),
    [malQ.data, scopeIds],
  );

  const malIds = useMemo(() => visadeMal.map((m) => m.id), [visadeMal]);

  const aktQ = useQuery({
    queryKey: ["aktivitet-batch", malIds.join(",")],
    queryFn: () => fetchAktiviteterForMalIds(malIds),
    enabled: malIds.length > 0,
  });

  const aktByMal = useMemo(() => {
    const m = new Map<string, Aktivitet[]>();
    for (const a of aktQ.data ?? []) {
      const arr = m.get(a.mal_id) ?? [];
      arr.push(a);
      m.set(a.mal_id, arr);
    }
    return m;
  }, [aktQ.data]);

  const avdelningar = orgs.filter((o) => o.niva === 3).sort((a, b) => a.sortering - b.sortering);
  const enheterByAvdelning = useMemo(() => {
    const map = new Map<string, Organisationsenhet[]>();
    for (const avd of avdelningar) {
      const desc = descendantsOf(avd.id, orgs);
      const list = sorteraHierarkiskt(
        orgs.filter((o) => desc.has(o.id) && o.id !== avd.id && o.niva >= 4),
      );
      map.set(avd.id, list);
    }
    return map;
  }, [orgs, avdelningar]);

  return (
    <>
      <PageHeader
        eyebrow="Följ upp din verksamhet"
        title="Löpande uppföljning av mina verksamhetsmål"
        description="Alla dina mål och aktiviteter samlat. Bocka av aktiviteter, skriv anteckningar och markera hela mål som klara — trafikljuset sätts i periodkommentarerna."
      />
      <PageContent>
        <button
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-1 font-sans text-sm font-semibold text-brand-teal hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Tillbaka till val
        </button>

        <div className="mb-6 flex items-start gap-3 rounded-lg border border-brand-teal/30 bg-brand-teal/[0.04] p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-teal" />
          <div className="text-sm">
            <div className="font-sans font-bold text-brand-ink">
              Här jobbar du löpande med dina mål — lägg till aktiviteter, dela ut att göra-punkter och bocka av.
            </div>
            <p className="mt-1 font-serif text-muted-foreground">
              Du kan lägga till aktiviteter och att göra-punkter direkt i målen här, peka ut vem som ansvarar och
              skicka en påminnelse. Utdelade punkter dyker upp på personens do-board. Vill du ändra själva målet? Gå
              till{" "}
              <Link to="/mal" className="font-semibold text-brand-teal hover:underline">
                Planera verksamheten
              </Link>
              .
            </p>
          </div>
        </div>

        <div><VyRad /></div>

        {(() => {
          const affLista = affQ.data ?? [];
          const omrLista = omrQ.data ?? [];
          const affById = new Map(affLista.map((a) => [a.id, a]));

          if (visadeMal.length === 0) {
            return (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center font-serif text-muted-foreground">
                  Inga mål för aktuellt urval.
                </CardContent>
              </Card>
            );
          }

          // affärsmål-id -> mål
          const perAff = new Map<string, Verksamhetsmal[]>();
          for (const m of visadeMal) {
            const key = m.affarsplansmal_id ?? "__ingen__";
            const arr = perAff.get(key) ?? [];
            arr.push(m);
            perAff.set(key, arr);
          }

          // målområde-id -> affärsmål-id[]
          const omradeOrdning: { id: string; titel: string; affIds: string[] }[] = [];
          for (const o of omrLista) {
            const affIds = affLista
              .filter((a) => a.malomrade_id === o.id && perAff.has(a.id))
              .map((a) => a.id);
            if (affIds.length) omradeOrdning.push({ id: o.id, titel: o.titel, affIds });
          }
          const ovrigaAff = affLista
            .filter((a) => !a.malomrade_id && perAff.has(a.id))
            .map((a) => a.id);
          const utanAff = perAff.has("__ingen__") ? ["__ingen__"] : [];
          if (ovrigaAff.length || utanAff.length) {
            omradeOrdning.push({
              id: "__ovrigt__",
              titel: "Övrigt",
              affIds: [...ovrigaAff, ...utanAff],
            });
          }

          return (
            <div className="space-y-10">
              {omradeOrdning.map((omr) => {
                const antal = omr.affIds.reduce((s, id) => s + (perAff.get(id)?.length ?? 0), 0);
                return (
                  <section key={omr.id} className="space-y-4">
                    <div className="flex flex-wrap items-baseline gap-3 border-b-2 border-brand-burgundy/25 pb-2">
                      <span className="rounded-full bg-brand-burgundy px-2.5 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-white">
                        Målområde
                      </span>
                      <h2 className="font-sans text-xl font-bold text-brand-ink">{omr.titel}</h2>
                      <span className="ml-auto font-serif text-xs text-muted-foreground">
                        {omr.affIds.length} affärsmål · {antal} verksamhetsmål
                      </span>
                    </div>

                    <div className="space-y-4">
                      {omr.affIds.map((key) => (
                        <AffarsmalBox
                          key={key}
                          titel={
                            key === "__ingen__"
                              ? "Ej kopplat till affärsmål"
                              : (affById.get(key)?.titel ?? "Affärsmål")
                          }
                          mal={perAff.get(key) ?? []}
                          orgById={orgById}
                          ar={ar}
                          period={period}
                          uppfMap={uppfMap}
                          aktByMal={aktByMal}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        })()}

      </PageContent>
    </>
  );
}

function AffarsmalBox({
  titel,
  mal,
  orgById,
  ar,
  period,
  uppfMap,
  aktByMal,
}: {
  titel: string;
  mal: Verksamhetsmal[];
  orgById: Map<string, Organisationsenhet>;
  ar: number;
  period: Period;
  uppfMap: Map<string, Uppfoljning>;
  aktByMal: Map<string, Aktivitet[]>;
}) {
  const [open, setOpen] = useState(true);

  const perEnhet = useMemo(() => {
    const map = new Map<string, Verksamhetsmal[]>();
    for (const m of mal) {
      const arr = map.get(m.enhet_id) ?? [];
      arr.push(m);
      map.set(m.enhet_id, arr);
    }
    return [...map.entries()]
      .map(([enhetId, lista]) => ({
        enhetId,
        namn: orgById.get(enhetId)?.namn ?? "Okänd enhet",
        lista,
      }))
      .sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
  }, [mal, orgById]);

  return (
    <section className="overflow-hidden rounded-2xl border-2 border-brand-teal/25 bg-brand-teal/[0.03] shadow-sm">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center gap-3 border-b-2 border-brand-teal/25 bg-brand-teal/[0.08] px-5 py-3 text-left transition-colors hover:bg-brand-teal/[0.13]"
      >
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-brand-teal" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-brand-teal" />
        )}
        <span className="rounded-full bg-brand-teal px-2.5 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-white">
          Affärsmål
        </span>
        <h3 className="font-sans text-lg font-bold text-brand-ink">{titel}</h3>
        <span className="ml-auto font-serif text-xs text-muted-foreground">
          {perEnhet.length} {perEnhet.length === 1 ? "enhet" : "enheter"} · {mal.length} verksamhetsmål
        </span>
      </button>

      {open && (
        <div className="space-y-4 p-4">
          {perEnhet.map((grp) => (
            <div
              key={grp.enhetId}
              className="rounded-xl border border-border bg-card/70 p-3"
            >
              <div className="mb-2 flex items-center gap-2 border-b border-dashed border-border pb-2">
                <Building2 className="h-4 w-4 shrink-0 text-brand-teal" />
                <span className="font-sans text-sm font-bold text-brand-ink">{grp.namn}</span>
                <span className="ml-auto font-serif text-[11px] text-muted-foreground">
                  {grp.lista.length} mål
                </span>
              </div>
              <div className="space-y-3">
                {grp.lista.map((m) => (
                  <LopandeMalKort
                    key={m.id}
                    mal={m}
                    enhetNamn={grp.namn}
                    ar={ar}
                    period={period}
                    uppf={uppfMap.get(m.id) ?? null}
                    aktiviteter={aktByMal.get(m.id) ?? []}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}


function LopandeMalKort({
  mal,
  enhetNamn,
  ar,
  period,
  uppf,
  aktiviteter,
}: {
  mal: Verksamhetsmal;
  enhetNamn: string;
  ar: number;
  period: Period;
  uppf: Uppfoljning | null;
  aktiviteter: Aktivitet[];
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { kanRedigeraMal } = usePermissions();
  const canEdit = kanRedigeraMal(mal.enhet_id);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Trafikljus>(uppf?.status ?? "ingen");
  const [anteckning, setAnteckning] = useState(uppf?.kommentar ?? "");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setStatus(uppf?.status ?? "ingen");
    setAnteckning(uppf?.kommentar ?? "");
    setDirty(false);
  }, [uppf?.status, uppf?.kommentar, mal.id, period, ar]);

  const isAvslutat = !!mal.avslutad_at;
  const totaltAkt = aktiviteter.length;
  const klaraAkt = aktiviteter.filter((a) => a.status === "klar").length;

  const upsertUppf = async (nyStatus: Trafikljus, nyText: string) => {
    const { error } = await supabase.from("uppfoljning").upsert(
      {
        mal_id: mal.id,
        ar,
        period,
        status: nyStatus,
        kommentar: nyText || null,
        skapad_av: user?.id ?? null,
      },
      { onConflict: "mal_id,period,ar" },
    );
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["uppf", ar, period] });
  };

  const spara = useMutation({
    mutationFn: () => upsertUppf(status, anteckning),
    onSuccess: () => {
      toast.success("Anteckning sparad");
      setDirty(false);
    },
    onError: (e: Error) => toast.error("Kunde inte spara", { description: e.message }),
  });

  /** Status sätts bara i periodkommentarerna – här visas den som läsläge. */
  const gaTillKommentarer = useContext(GaTillKommentarerContext);


  const namnFor = usePersonNamn();
  const [nyAkt, setNyAkt] = useState(false);
  const [nyAktTitel, setNyAktTitel] = useState("");
  const [nyAktDeadline, setNyAktDeadline] = useState("");
  const [nyAktAnsvarig, setNyAktAnsvarig] = useState<string | null>(null);
  const [nyAktMedverkande, setNyAktMedverkande] = useState<string[]>([]);
  const [nyAktHelaTeamet, setNyAktHelaTeamet] = useState(false);

  const skapaAktivitet = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("aktivitet").insert({
        mal_id: mal.id,
        titel: nyAktTitel.trim(),
        status: "ej_pabörjad",
        deadline: nyAktDeadline || null,
        ansvarig_user_id: nyAktAnsvarig,
        medverkande_user_ids: medverkandeIds(nyAktMedverkande, nyAktAnsvarig),
        hela_teamet: nyAktHelaTeamet,
        ansvarig: nyAktAnsvarig ? namnFor(nyAktAnsvarig) : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNyAkt(false);
      setNyAktTitel("");
      setNyAktDeadline("");
      setNyAktAnsvarig(null);
      setNyAktMedverkande([]);
      setNyAktHelaTeamet(false);
      qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
      qc.invalidateQueries({ queryKey: ["do-kort"] });
      toast.success("Aktiviteten är tillagd");
    },
    onError: (e: Error) => toast.error("Kunde inte spara aktiviteten", { description: e.message }),
  });

  /** Ovsparade val av ansvarig per aktivitet – sparas först när man trycker Spara. */
  const [valdAnsvarig, setValdAnsvarig] = useState<Record<string, string | null>>({});

  const sattAktivitetsansvarig = useMutation({
    mutationFn: async ({ a, userId }: { a: Aktivitet; userId: string | null }) => {
      const { error } = await supabase
        .from("aktivitet")
        .update({ ansvarig_user_id: userId, ansvarig: userId ? namnFor(userId) : null })
        .eq("id", a.id);
      if (error) throw error;
      return a.id;
    },
    onSuccess: (id) => {
      setValdAnsvarig((s) => {
        const n = { ...s };
        delete n[id];
        return n;
      });
      qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
      qc.invalidateQueries({ queryKey: ["do-kort"] });
      toast.success("Ansvarig sparad");
    },
    onError: (e: Error) => toast.error("Kunde inte sätta ansvarig", { description: e.message }),
  });

  const paminnAktivitet = useMutation({
    mutationFn: (a: Aktivitet) =>
      skickaPaminnelse({
        mottagareId: a.ansvarig_user_id as string,
        rubrik: `Påminnelse: ${a.titel}`,
        meddelande: `Aktivitet i målet "${mal.titel}"${a.deadline ? ` · deadline ${a.deadline}` : ""}.`,
        malId: mal.id,
        fransNamn: (user?.user_metadata?.namn as string | undefined) ?? user?.email ?? null,
      }),
    onSuccess: () => toast.success("Påminnelse skickad"),
    onError: (e: Error) => toast.error("Kunde inte skicka påminnelse", { description: e.message }),
  });

  const toggleAktivitet = useMutation({
    mutationFn: async (a: Aktivitet) => {
      const nyStatus = a.status === "klar" ? "pagaende" : "klar";
      const { error } = await supabase
        .from("aktivitet")
        .update({ status: nyStatus })
        .eq("id", a.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
    },
    onError: (e: Error) => toast.error("Kunde inte uppdatera aktivitet", { description: e.message }),
  });

  const avslutaMalet = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("verksamhetsmal")
        .update({
          avslutad_at: new Date().toISOString(),
          avslutad_av: user?.id ?? null,
          avslutad_utfall: "uppnatt",
        })
        .eq("id", mal.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Målet är markerat som klart!");
      qc.invalidateQueries({ queryKey: ["mal", ar] });
    },
    onError: (e: Error) => toast.error("Kunde inte avsluta målet", { description: e.message }),
  });

  const oppnaMalIgen = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("verksamhetsmal")
        .update({
          avslutad_at: null,
          avslutad_av: null,
          avslutad_utfall: null,
          avslutad_kommentar: null,
        })
        .eq("id", mal.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Målet är öppet igen");
      qc.invalidateQueries({ queryKey: ["mal", ar] });
    },
    onError: (e: Error) => toast.error("Kunde inte öppna målet", { description: e.message }),
  });

  return (
    <Card
      className={
        "border-border/70 " +
        (isAvslutat ? "ring-1 ring-brand-green/40 bg-brand-green/[0.04]" : "")
      }
    >
      <CardContent className="p-0">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-3 p-4 text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center">
            {isAvslutat ? (
              <Trophy className="h-6 w-6 text-brand-green" />
            ) : (
              <TrafikljusDot status={status} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-sans text-base font-bold">
              {mal.titel}
              {!canEdit && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
              {isAvslutat && (
                <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-sans font-bold uppercase text-brand-green">
                  Klart
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>{enhetNamn}</span>
              {mal.agare && <span>· {mal.agare}</span>}
              {totaltAkt > 0 && (
                <span>· {klaraAkt}/{totaltAkt} aktiviteter klara</span>
              )}
            </div>
          </div>
          {open ? (
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          )}
        </button>

        {open && (
          <div className="border-t border-border p-4 pt-4 space-y-5">
            {mal.beskrivning && (
              <p className="font-serif text-sm text-muted-foreground">{rikTextTillPlain(mal.beskrivning)}</p>
            )}

            {!isAvslutat && (
              <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Status för {PERIOD_LABEL[period]}
                  </span>
                  <span className="flex items-center gap-2 font-sans text-sm font-bold">
                    <TrafikljusDot status={status} />
                    {status === "ingen" ? "Inte satt ännu" : TRAFIKLJUS_LABEL[status]}
                  </span>
                  {status !== "ingen" && uppf?.updated_at && (
                    <span className="font-serif text-xs text-muted-foreground">
                      satt {new Date(uppf.updated_at).toLocaleDateString("sv-SE")}
                      {namnFor(uppf.skapad_av) ? ` av ${namnFor(uppf.skapad_av)}` : ""}
                    </span>
                  )}
                  {gaTillKommentarer && (
                    <button
                      onClick={gaTillKommentarer}
                      className="ml-auto inline-flex items-center gap-1 font-sans text-xs font-semibold text-brand-teal hover:underline"
                    >
                      {canEdit ? "Sätt eller ändra i periodkommentarer" : "Öppna periodkommentarer"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 font-serif text-xs text-muted-foreground">
                  Trafikljuset sätts i periodkommentarerna, där det också lämnas in.
                </p>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <ListChecks className="h-4 w-4" />
                Aktiviteter
              </div>
              {aktiviteter.length === 0 && !nyAkt && (
                <div className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Inga aktiviteter registrerade ännu.
                </div>
              )}
              {aktiviteter.length > 0 && (
                <ul className="space-y-3">
                  {aktiviteter.map((a) => {
                    const klar = a.status === "klar";
                    const ansvarigNamn = namnFor(a.ansvarig_user_id) ?? a.ansvarig;
                    return (
                      <li
                        key={a.id}
                        className={
                          "rounded-lg border border-l-4 p-3 shadow-sm transition-shadow hover:shadow-md " +
                          (klar
                            ? "border-brand-green/30 border-l-brand-green bg-brand-green/[0.06]"
                            : "border-brand-teal/25 border-l-brand-teal bg-brand-teal/[0.05]")
                        }
                      >
                        <div className="flex items-start gap-2">
                          <button
                            onClick={() => canEdit && toggleAktivitet.mutate(a)}
                            disabled={!canEdit || toggleAktivitet.isPending}
                            className={
                              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all " +
                              (klar
                                ? "border-brand-green bg-brand-green text-white"
                                : "border-border bg-white hover:border-brand-green")
                            }
                          >
                            {klar ? <CheckCircle2 className="h-4 w-4" strokeWidth={3} /> : <Circle className="h-3 w-3 opacity-0" />}
                          </button>
                          <div className="flex-1">
                            <div className={"font-sans text-sm font-semibold " + (klar ? "line-through text-muted-foreground" : "text-foreground")}>
                              {a.titel}
                            </div>
                            {a.beskrivning && (
                              <div className={"whitespace-pre-line text-xs text-muted-foreground " + (klar ? "line-through" : "")}>
                                {rikTextTillPlain(a.beskrivning)}
                              </div>
                            )}
                            <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                              <span>{AKTIVITET_LABEL[a.status]}</span>
                              {a.deadline && <span>· deadline {new Date(a.deadline).toLocaleDateString("sv-SE")}</span>}
                              {ansvarigNamn && <span>· Huvudansvarig: {ansvarigNamn}</span>}
                            </div>
                            <MedverkandeLista ids={a.medverkande_user_ids} />
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-1.5">
                              <PersonSelect
                                value={
                                  a.id in valdAnsvarig
                                    ? valdAnsvarig[a.id]
                                    : (a.ansvarig_user_id ?? null)
                                }
                                onChange={(id) => setValdAnsvarig((s) => ({ ...s, [a.id]: id }))}
                                placeholder="Ingen ansvarig"
                                enhetId={mal.enhet_id}
                                className="h-8 w-[170px] bg-white text-xs"
                              />

                              {a.id in valdAnsvarig && valdAnsvarig[a.id] !== (a.ansvarig_user_id ?? null) && (
                                <Button
                                  size="sm"
                                  className="h-8 px-2 text-xs"
                                  disabled={sattAktivitetsansvarig.isPending}
                                  onClick={() =>
                                    sattAktivitetsansvarig.mutate({ a, userId: valdAnsvarig[a.id] })
                                  }
                                >
                                  Spara
                                </Button>
                              )}


                              {a.ansvarig_user_id && !klar && (
                                <button
                                  title="Skicka påminnelse"
                                  onClick={() => paminnAktivitet.mutate(a)}
                                  disabled={paminnAktivitet.isPending}
                                  className="rounded p-1 text-muted-foreground hover:text-brand-teal"
                                >
                                  <Bell className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="pl-7">
                          {canEdit && <Aktivitetsmedverkande value={a.medverkande_user_ids} huvudansvarig={a.ansvarig_user_id}
                            helaTeamet={a.hela_teamet ?? false}
                            onHelaTeametChange={async (hela_teamet) => {
                              const { error } = await supabase.from("aktivitet").update({ hela_teamet, ...(hela_teamet ? {} : { medverkande_user_ids: [] }) }).eq("id", a.id);
                              if (error) { toast.error("Kunde inte spara medverkande", { description: error.message }); return; }
                              qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
                              toast.success(hela_teamet ? "Hela teamet medverkar nu" : "Teamet är borttaget som medverkande");
                            }}
                            onChange={async (ids) => {
                              const { error } = await supabase.from("aktivitet").update({ medverkande_user_ids: ids }).eq("id", a.id);
                              if (error) { toast.error("Kunde inte spara medverkande", { description: error.message }); return; }
                              qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
                              toast.success("Medverkande uppdaterade");
                            }} />}
                          <AktivitetPunkterOchAnteckning malId={mal.id} malTitel={mal.titel} aktivitetId={a.id} canEdit={canEdit} initial={(a as { anteckning?: string | null }).anteckning ?? ""} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {canEdit && !nyAkt && (
                <Button size="sm" variant="outline" className="mt-2" onClick={() => setNyAkt(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Lägg till aktivitet
                </Button>
              )}

              {canEdit && nyAkt && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 p-2">
                  <Input
                    autoFocus
                    value={nyAktTitel}
                    onChange={(e) => setNyAktTitel(e.target.value)}
                    placeholder="Vad ska göras i målet?"
                    className="h-9 min-w-[220px] flex-1 bg-white"
                  />
                  <PersonSelect value={nyAktAnsvarig} onChange={setNyAktAnsvarig} enhetId={mal.enhet_id} />
                  <Aktivitetsmedverkande value={nyAktMedverkande} huvudansvarig={nyAktAnsvarig} onChange={setNyAktMedverkande} helaTeamet={nyAktHelaTeamet} onHelaTeametChange={setNyAktHelaTeamet} />
                  <Input
                    type="date"
                    value={nyAktDeadline}
                    onChange={(e) => setNyAktDeadline(e.target.value)}
                    className="h-9 w-[150px] bg-white"
                  />
                  <Button
                    size="sm"
                    disabled={!nyAktTitel.trim() || skapaAktivitet.isPending}
                    onClick={() => skapaAktivitet.mutate()}
                  >
                    Spara aktivitet
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setNyAkt(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            <UppgiftLista
              malId={mal.id}
              malTitel={mal.titel}
              canEdit={canEdit}
              rubrik="Övriga uppgifter på målet"
              undertext="Hamnar på den ansvariges do-board."
              knappText="Lägg till uppgift"
              doljTom
              ram="rounded-lg border border-dashed border-border bg-muted/20 p-3"
            />
          

            <MattVardenSection malId={mal.id} ar={ar} period={period} canEdit={canEdit} />



            {!isAvslutat && (
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <label className="mb-1 block font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Anteckning för målet
                </label>
                <p className="mb-2 text-xs text-muted-foreground">Gäller hela målet. Anteckningar för en enskild aktivitet skrivs vid aktiviteten ovan.</p>
                <RichText
                  value={anteckning}
                  onChange={(e) => { setAnteckning(e.target.value); setDirty(true); }}
                  placeholder={canEdit ? "Kort löpande anteckning om målet…" : "Ingen anteckning."}
                  rows={2}
                  readOnly={!canEdit}
                />
                {canEdit && (
                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant={dirty ? "default" : "outline"}
                      onClick={() => spara.mutate()}
                      disabled={!dirty || spara.isPending}
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {dirty ? "Spara anteckning" : "Sparat"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {canEdit && (
              <div className="flex justify-end border-t border-border pt-4">
                {isAvslutat ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => oppnaMalIgen.mutate()}
                    disabled={oppnaMalIgen.isPending}
                  >
                    Öppna målet igen
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => avslutaMalet.mutate()}
                    disabled={avslutaMalet.isPending}
                    className="bg-brand-green hover:bg-brand-green/90"
                  >
                    <Trophy className="mr-1.5 h-4 w-4" />
                    Markera målet uppnått och klart
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Mätvärden per period ────────────────────────────────────────────── */

function MattVardenSection({
  malId,
  ar,
  period,
  canEdit,
}: {
  malId: string;
  ar: number;
  period: Period;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const mattQ = useQuery({
    queryKey: ["matt", malId],
    queryFn: () => fetchMattForMal(malId),
  });
  const vardenQ = useQuery({
    queryKey: ["mattvarden", malId, ar],
    queryFn: () => fetchMattvardenForMal(malId, ar),
  });

  const [pending, setPending] = useState<Record<string, string>>({});
  const [sparar, setSparar] = useState(false);

  const matt = mattQ.data ?? [];
  const varden = vardenQ.data ?? [];

  const vardeFor = (matt_id: string) =>
    varden.find((v) => v.matt_id === matt_id && v.period === period)?.varde ?? null;

  const dirtyCount = Object.keys(pending).length;

  const spara = async () => {
    if (dirtyCount === 0) return;
    if (Object.values(pending).some((v) => !giltigtTal(v))) return toast.info("Kontrollera utfallet", { description: TALHJALP, duration: 10000 });
    setSparar(true);
    try {
      const rows = Object.entries(pending).map(([matt_id, v]) => ({
        matt_id,
        period,
        ar,
        varde: tolkaTal(v),
      }));
      const { error } = await supabase
        .from("mattvarde")
        .upsert(rows, { onConflict: "matt_id,period,ar" });
      if (error) throw error;
      toast.success(`${dirtyCount} värde${dirtyCount === 1 ? "" : "n"} sparade`);
      setPending({});
      qc.invalidateQueries({ queryKey: ["mattvarden", malId, ar] });
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : "" });
    } finally {
      setSparar(false);
    }
  };

  const laggTillKnapp = canEdit ? (
    <Link
      to="/mal/redigera/$malId"
      params={{ malId }}
      search={{ steg: "matt" }}
      className="inline-flex items-center gap-1 rounded-md border border-brand-teal/40 bg-card px-2 py-1 font-sans text-xs font-semibold text-brand-teal transition-colors hover:bg-brand-teal/10"
    >
      <Plus className="h-3.5 w-3.5" /> Lägg till nyckeltal
    </Link>
  ) : null;

  if (matt.length === 0) {
    return (
      <div className="rounded-lg border border-org-yellow/50 bg-org-yellow/[0.08] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Gauge className="h-4 w-4" />
            Nyckeltal
          </div>
          {laggTillKnapp}
        </div>
        <div className="text-xs text-muted-foreground">Inga nyckeltal kopplade till målet ännu.</div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-org-yellow/50 bg-org-yellow/[0.08] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Gauge className="h-4 w-4" />
          Nyckeltal — mätvärden för {PERIOD_LABEL[period]} {ar}
        </div>
        {laggTillKnapp}
        {dirtyCount > 0 && canEdit && (
          <Button
            size="sm"
            onClick={spara}
            disabled={sparar}
            className="bg-brand-red hover:bg-brand-red/90"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {sparar ? "Sparar…" : `Spara ${dirtyCount} värde${dirtyCount === 1 ? "" : "n"}`}
          </Button>
        )}
      </div>
      <div className="space-y-2">
        {matt.filter((m) => mattHarPeriod(m.frekvens, period)).length === 0 && (
          <div className="rounded-md border border-dashed border-org-yellow/60 bg-card/70 p-3 text-xs text-muted-foreground">
            Inga nyckeltal följs upp i {PERIOD_LABEL[period]} – de rapporteras i andra perioder.
          </div>
        )}
        {matt.filter((m) => mattHarPeriod(m.frekvens, period)).map((m) => {
          const dirty = pending[m.id] !== undefined;
          const current = dirty ? pending[m.id] : europeisktTal(vardeFor(m.id));
          return (
            <div
              key={m.id}
              className={
                "flex flex-wrap items-center gap-3 rounded-md border p-3 " +
                (dirty ? "border-brand-red bg-brand-cream/40" : "border-border bg-card")
              }
            >
              <div className="min-w-0 flex-1">
                <Link
                  to="/nyckeltal/$mattId"
                  params={{ mattId: m.id }}
                  className="font-sans text-sm font-semibold hover:underline"
                >
                  {m.namn}
                </Link>
                <div className="text-[11px] text-muted-foreground">
                  Enhet: {m.enhet_text ?? "—"} · Målvärde: {visaTal(m.malvarde)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground whitespace-nowrap">
                  Utfall
                </Label>
                <TalInput
                  className={"h-8 w-28 " + (dirty ? "border-brand-red ring-1 ring-brand-red/40" : "")}
                  value={current}
                  onChange={(e) =>
                    setPending((p) => ({ ...p, [m.id]: e.target.value }))
                  }
                  readOnly={!canEdit}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Enhetlig stegsektion — samma layout för steg 1, 2 och 3 ─────────── */
function StangdFieldset({ children }: { children: React.ReactNode }) {
  const { period, ar } = usePeriod();
  const oppen = usePeriodOppen(ar, period);
  const stangd = oppen.data === false;
  return (
    <fieldset disabled={stangd} className={stangd ? "min-w-0 opacity-75" : "min-w-0"}>
      {children}
    </fieldset>
  );
}

function PeriodKnapp({ p, active, ar, onClick }: { p: Period; active: boolean; ar: number; onClick: () => void }) {
  const oppen = usePeriodOppen(ar, p);
  const arOppen = oppen.data !== false;
  return (
    <button
      onClick={onClick}
      className={
        "flex h-[76px] w-[190px] flex-col items-start justify-center rounded-lg border-2 px-4 py-2 text-left font-sans text-sm font-bold transition-all " +
        (active
          ? "border-brand-teal bg-brand-teal text-white shadow-md"
          : "border-border bg-white text-foreground hover:border-brand-teal/50 hover:bg-brand-teal/5")
      }
    >
      <span>{p === "Budget" ? "Planera verksamheten" : PERIOD_LABEL[p]}</span>
      {p === "Budget" && (
        <span className={"text-[11px] font-semibold " + (active ? "text-white/85" : "text-muted-foreground")}>Mål &amp; budget</span>
      )}
      <span className={"mt-0.5 flex items-center gap-1 text-[11px] font-semibold " + (active ? "text-white/85" : arOppen ? "text-brand-green" : "text-muted-foreground")}>
        {arOppen ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : <Lock className="h-3 w-3" />}
        {arOppen ? "Öppen för rapportering" : "Stängd"}
      </span>
    </button>
  );
}

function StegSektion({
  nummer,
  titel,
  underrubrik,
  ikon,
  totaltSteg = 4,
  klara,
  totalt,
  oppen,
  onToggle,
  gorSaHar,
  children,
}: {
  nummer: 1 | 2 | 3;
  /** Totalt antal steg i flödet (3 utan sammanfattningssteg, annars 4). */
  totaltSteg?: number;
  titel: string;
  underrubrik: string;
  ikon: React.ReactNode;
  klara: number;
  totalt: number;
  oppen: boolean;
  onToggle: () => void;
  /** Korta punkter som beskriver exakt vad användaren ska göra i steget. */
  gorSaHar?: string[];
  children: React.ReactNode;
}) {
  const allaKlara = totalt > 0 && klara === totalt;
  return (
    <section
      className={
        "overflow-hidden rounded-2xl border bg-card shadow-sm transition-all " +
        (oppen ? "border-brand-teal/40 shadow-md" : "border-border hover:-translate-y-0.5 hover:shadow-md")
      }
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={oppen}
        className="flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left"
      >
        <span
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-sans text-base font-bold transition-transform " +
            (allaKlara
              ? "bg-brand-green text-white"
              : oppen
                ? "bg-brand-teal text-white scale-105"
                : "bg-muted text-muted-foreground")
          }
        >
          {allaKlara ? <CheckCircle2 className="h-5 w-5" /> : nummer}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-sans text-base font-bold text-brand-ink">
              Steg {nummer} av {totaltSteg} · {titel}
            </span>
            <span className="text-muted-foreground">{ikon}</span>
          </span>
          <span className="mt-0.5 block font-serif text-sm text-muted-foreground">
            {underrubrik}
          </span>

        </span>
        <span
          className={
            "shrink-0 rounded-full px-2.5 py-1 font-sans text-[11px] font-bold " +
            (allaKlara ? "bg-brand-green/15 text-brand-green" : "bg-muted text-muted-foreground")
          }
        >
          {klara}/{totalt} klara
        </span>
        <ChevronDown
          className={"h-5 w-5 shrink-0 text-muted-foreground transition-transform " + (oppen ? "rotate-180" : "")}
        />
      </button>
      {oppen && (
        <div className="border-t border-border/70 bg-background/40 p-5">
          {gorSaHar && gorSaHar.length > 0 && (
            <div className="mb-5 rounded-xl border-l-4 border-brand-teal bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2 font-sans text-sm font-bold text-brand-ink">
                <ListChecks className="h-4 w-4 text-brand-teal" />
                Gör så här i steg {nummer}
              </div>
              <ol className="mt-2 space-y-1.5">
                {gorSaHar.map((rad, i) => (
                  <li key={rad} className="flex gap-2 font-serif text-sm leading-relaxed text-muted-foreground">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 font-sans text-[11px] font-bold text-brand-teal">
                      {i + 1}
                    </span>
                    <span>{rad}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <StangdFieldset>{children}</StangdFieldset>
        </div>
      )}
    </section>
  );
}

/* ── Överblick: vad underenheterna har rapporterat ────────────────────── */

function UnderenheterOverblick({
  enhetId,
  orgs,
  alltMal,
  uppfMap,
  ekonomiMap,
  enhetKlarMap,
}: {
  enhetId: string;
  orgs: Organisationsenhet[];
  alltMal: Verksamhetsmal[];
  uppfMap: Map<string, Uppfoljning>;
  ekonomiMap: Map<string, Ekonomikommentar>;
  enhetKlarMap: Map<string, EnhetUppfoljning>;
}) {
  const [open, setOpen] = useState(false);
  const barn = useMemo(
    () =>
      orgs
        .filter((o) => o.parent_id === enhetId)
        .sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn)),
    [orgs, enhetId],
  );
  if (barn.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left"
      >
        <MessageSquare className="h-4 w-4 text-brand-teal" />
        <span className="flex-1 font-sans text-sm font-bold text-brand-ink">
          Vad underenheterna har rapporterat ({barn.length} st)
        </span>
        <ChevronDown
          className={"h-4 w-4 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")}
        />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border/70 p-4">
          <p className="text-xs text-muted-foreground">
            Läsläge — texterna är skrivna av respektive underenhets chef. Fäll ut en enhet för att
            läsa dess mål, ekonomi och sammanfattning.
          </p>
          {barn.map((b) => (
            <UnderenhetKort
              key={b.id}
              enhet={b}
              barnMal={alltMal.filter((m) => m.enhet_id === b.id)}
              uppfMap={uppfMap}
              eko={ekonomiMap.get(b.id)}
              rad={enhetKlarMap.get(b.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function UnderenhetKort({
  enhet,
  barnMal,
  uppfMap,
  eko,
  rad,
}: {
  enhet: Organisationsenhet;
  barnMal: Verksamhetsmal[];
  uppfMap: Map<string, Uppfoljning>;
  eko?: Ekonomikommentar;
  rad?: EnhetUppfoljning;
}) {
  const [open, setOpen] = useState(false);
  const counts = { gron: 0, gul: 0, rod: 0, ingen: 0 };
  for (const m of barnMal) counts[(uppfMap.get(m.id)?.status ?? "ingen") as Trafikljus] += 1;

  return (
    <div className="overflow-hidden rounded-lg border border-border/70 bg-background/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer flex-wrap items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/40"
      >
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <span className="font-sans text-sm font-bold">{enhet.namn}</span>
        {rad?.inskickad_at ? (
          <span className="rounded-full bg-brand-green/15 px-2 py-0.5 font-sans text-[10px] font-bold text-brand-green">
            INSKICKAD
          </span>
        ) : (
          <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-[10px] font-bold text-muted-foreground">
            EJ INSKICKAD
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span>{barnMal.length} mål</span>
          {counts.gron > 0 && <Chip tone="gron" n={counts.gron} />}
          {counts.gul > 0 && <Chip tone="gul" n={counts.gul} />}
          {counts.rod > 0 && <Chip tone="rod" n={counts.rod} />}
          <ChevronDown
            className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")}
          />
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-border/70 bg-card/60 p-3">
          <section>
            <SektionRubrik>Mål och kommentarer</SektionRubrik>
            {barnMal.length === 0 ? (
              <p className="text-sm italic text-muted-foreground">Inga mål registrerade.</p>
            ) : (
              <ul className="space-y-2">
                {barnMal.map((m) => {
                  const u = uppfMap.get(m.id);
                  return (
                    <li
                      key={m.id}
                      className="flex gap-2 rounded-md border border-border/60 bg-background/70 p-2.5"
                    >
                      <TrafikljusDot status={(u?.status ?? "ingen") as Trafikljus} />
                      <div className="min-w-0 flex-1">
                        <div className="font-sans text-sm font-semibold">{m.titel}</div>
                        {u?.kommentar ? (
                          <RikTextVisning
                            text={u.kommentar}
                            className="mt-1 text-sm text-muted-foreground"
                          />
                        ) : (
                          <div className="mt-1 text-sm italic text-muted-foreground">
                            Ingen kommentar ännu
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <SektionRubrik>Ekonomikommentar</SektionRubrik>
            <div className="rounded-md border border-border/60 bg-background/70 p-2.5">
              {eko?.kommentar ? (
                <RikTextVisning text={eko.kommentar} className="text-sm text-muted-foreground" />
              ) : (
                <div className="text-sm italic text-muted-foreground">
                  Ingen ekonomikommentar ännu
                </div>
              )}
            </div>
          </section>

          {(rad?.overgripande_kommentar || rad?.overgripande_ekonomi_kommentar) && (
            <section>
              <SektionRubrik>Enhetens egen sammanfattning</SektionRubrik>
              <div className="grid gap-3 md:grid-cols-2">
                {rad?.overgripande_kommentar && (
                  <div className="rounded-md border border-border/60 bg-background/70 p-2.5">
                    <div className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      Mål
                    </div>
                    <RikTextVisning
                      text={rad.overgripande_kommentar}
                      className="text-sm text-muted-foreground"
                    />
                  </div>
                )}
                {rad?.overgripande_ekonomi_kommentar && (
                  <div className="rounded-md border border-border/60 bg-background/70 p-2.5">
                    <div className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      Ekonomi
                    </div>
                    <RikTextVisning
                      text={rad.overgripande_ekonomi_kommentar}
                      className="text-sm text-muted-foreground"
                    />
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function SektionRubrik({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 font-sans text-xs font-bold uppercase tracking-wide text-brand-teal">
      {children}
    </div>
  );
}

function Chip({ tone, n }: { tone: "gron" | "gul" | "rod"; n: number }) {
  const cls =
    tone === "gron"
      ? "bg-brand-green/15 text-brand-green"
      : tone === "gul"
        ? "bg-amber-500/15 text-amber-700"
        : "bg-destructive/15 text-destructive";
  return (
    <span className={"rounded-full px-1.5 py-0.5 font-sans text-[10px] font-bold " + cls}>{n}</span>
  );
}

function AktivitetPunkterOchAnteckning({ malId, malTitel, aktivitetId, canEdit, initial }: { malId: string; malTitel: string; aktivitetId: string; canEdit: boolean; initial: string }) {
  const [oppen, setOppen] = useState(!!initial.trim());
  const visaKnapp = canEdit && !oppen;
  return (
    <>
      <UppgiftLista
        malId={malId}
        malTitel={malTitel}
        aktivitetId={aktivitetId}
        canEdit={canEdit}
        kompakt
        extraKnapp={visaKnapp ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setOppen(true)} className="h-8 bg-card px-3 text-xs font-medium">
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Skriv anteckning
          </Button>
        ) : undefined}
      />
      {(oppen || (!canEdit && initial.trim())) && <AktivitetAnteckning aktivitetId={aktivitetId} initial={initial} canEdit={canEdit} />}
    </>
  );
}

function AktivitetAnteckning({ aktivitetId, initial, canEdit }: { aktivitetId: string; initial: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const [text, setText] = useState(initial);
  const [sparar, setSparar] = useState(false);
  useEffect(() => { setText(initial); }, [initial]);
  const dirty = text !== initial;
  return (
    <div className="mt-2 rounded-md border border-border bg-card p-2">
      <label className="mb-1 block font-sans text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Anteckning för aktiviteten</label>
      <RichText value={text} onChange={(e) => setText(e.target.value)} placeholder={canEdit ? "Kort anteckning om aktiviteten…" : "Ingen anteckning."} rows={2} readOnly={!canEdit} />
      {canEdit && (
        <div className="mt-2 flex justify-end">
          <Button size="sm" variant={dirty ? "default" : "outline"} disabled={!dirty || sparar} onClick={async () => {
            setSparar(true);
            const { error } = await supabase.from("aktivitet").update({ anteckning: text }).eq("id", aktivitetId);
            setSparar(false);
            if (error) { toast.error("Kunde inte spara anteckningen", { description: error.message }); return; }
            qc.invalidateQueries({ queryKey: ["aktivitet-batch"] });
            toast.success("Anteckningen är sparad");
          }}>
            <Save className="mr-1.5 h-3.5 w-3.5" />{dirty ? "Spara anteckning" : "Sparat"}
          </Button>
        </div>
      )}
    </div>
  );
}
