import { SANNOLIKHET_SKALA, KONSEKVENS_SKALA, PLANGRANS_RISKVARDE } from "@/lib/internkontroll";
import { rikTextTillPlain } from "@/lib/rik-text";
import { useAktivtAr } from "@/lib/verksamhetsar";
import { useValtAr } from "@/lib/verksamhetsar";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { inomEnhetsvy } from "@/lib/enhet-scope";
import {
  fetchOrganisationsenheter,
  fetchProfiler,
  fetchVerksamhetsmal,
  type Profil,
  type Verksamhetsmal,
} from "@/lib/data";
import {
  skapaEllerHamtaPlan,
  fetchPlaner,
  fetchRisker,
  rikstniva,
  riskvarde,
  RISK_NIVA_LABEL,
  RISK_NIVA_FARG,
  type RiskStatus,
  FREKVENS_LABEL,
  type KontrollmomentFrekvens,
} from "@/lib/internkontroll";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText, RikTextVisning } from "@/components/rik-text";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { RiskMalVal } from "@/components/risk-malkoppling";
import { sparaRiskMal } from "@/lib/risk-malkoppling";
import { malForRisk, valdaRiskMal, riskensHantering } from "@/lib/riskhantering";
import { KontrollForslagPanel } from "@/components/kontroll-forslag";
import { RiskAndraBedomning } from "@/components/risk-andra-bedomning";
import { riskTillrackligtBeskriven } from "@/lib/riskunderlag";
import { kraverMotivering, type Riskbedomning } from "@/lib/riskbedomning";
import {
  ArrowLeft, ArrowRight, Check, Building2, AlertTriangle, ClipboardList, Gauge, Link2, ShieldCheck, Plus, Trash2, AlertCircle,
  Save, ListChecks, PartyPopper, Sparkles, Info,
  ChevronRight,
} from "lucide-react";

import { RISKOMRADEN, delomradenFor, type Riskomrade } from "@/lib/riskomraden";
import { cn } from "@/lib/utils";
import { ArSelectItems } from "@/components/ar-select-items";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { kontrollUtkastTillRad, nyttKontrollUtkast, type KontrollUtkast } from "@/lib/kontrollutkast";

export const Route = createFileRoute("/_authenticated/intern-kontroll/risk/ny")({
  head: () => ({ meta: [
    { title: "Registrera risk | Rodret Organisationen" },
    { name: "description", content: "Registrera och bedöm enhetens risker i Rodret inför internkontrollens beredning." },
    { property: "og:title", content: "Registrera risk | Rodret Organisationen" },
    { property: "og:description", content: "Registrera och bedöm enhetens risker inför internkontrollens beredning." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RiskHub,
});

const STEPS = [
  { key: "enhet", label: "Enhet & år", icon: Building2 },
  { key: "omrade", label: "Riskområde", icon: ClipboardList },
  { key: "risk", label: "Risken", icon: AlertTriangle },
  { key: "vardering", label: "Värdering", icon: Gauge },
  { key: "kontroll", label: "Hantering & kontroll", icon: ShieldCheck },
  { key: "sammanfattning", label: "Sammanfattning av risk", icon: ListChecks },
] as const;


function RiskHub() {
  const { scope, scopedEnhetIds } = useScope();
  const perm = usePermissions();
  const kanRegistrera = [...scopedEnhetIds].some((id) => perm.kanInternkontroll(id));
  const [view, setView] = useState<"hub" | "wizard">("hub");
  const [wizardKey, setWizardKey] = useState(0);
  if (view === "wizard")
    return (
      <NyRiskGuide
        key={`${scope.mode === "enhet" ? scope.enhetId : "org"}:${wizardKey}`}
        onBack={() => setView("hub")}
        onRegisterAnother={() => setWizardKey((k) => k + 1)}
      />
    );
  return (
    <div className="space-y-6">
      <RiskIngress />
      <div className="grid gap-6 md:grid-cols-2">
        <Button
          variant="outline"
          disabled={!kanRegistrera}
          onClick={() => setView("wizard")}
          className="group relative block h-auto whitespace-normal overflow-hidden rounded-2xl border border-brand-burgundy/20 bg-card p-8 text-left shadow-sm transition-all hover:border-brand-burgundy/45"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-burgundy/12 text-brand-burgundy">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="mt-1 font-sans text-2xl font-bold">Registrera ny risk</h2>
          <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
            Följ guiden: välj enhet, beskriv risken och bedöm sannolikhet och konsekvens. Internkontrollansvarig går igenom alla registrerade risker.
          </p>
          <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-burgundy">
            Öppna registreringsguiden
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Button>

        <Link
          to="/intern-kontroll/riskanalys"
          className="group relative overflow-hidden rounded-2xl border border-brand-teal/20 bg-gradient-to-br from-white via-white to-brand-teal/8 p-8 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-brand-teal/45 hover:shadow-xl"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/12 text-brand-teal">
            <Gauge className="h-7 w-7" />
          </div>
          <h2 className="mt-1 font-sans text-2xl font-bold">Öppna riskanalys</h2>
          <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
            Se riskmatris, hierarki och tabell över alla registrerade risker med koppling
            till åtgärder och internkontrollplanen.
          </p>
          <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-teal">
            Gå till riskanalys
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      </div>

      <MinaRiskerLista />
    </div>
  );
}

function MinaRiskerLista() {
  const { scopedEnhetIds, scopeLabel } = useScope();
  const ar = useAktivtAr();
  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });
  const synligaPlaner = (planer.data ?? []).filter(
    (p) => inomEnhetsvy(p.enhet_id, scopedEnhetIds),
  );
  const planIdsKey = synligaPlaner.map((p) => p.id).join(",");
  const risker = useQuery({
    queryKey: ["ik-risker-hub", planIdsKey],
    queryFn: async () => {
      const alla = await Promise.all(synligaPlaner.map((p) => fetchRisker(p.id)));
      return alla.flat();
    },
    enabled: synligaPlaner.length > 0,
  });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const enhetForPlan = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of synligaPlaner) {
      const o = (orgs.data ?? []).find((x) => x.id === p.enhet_id);
      m.set(p.id, o?.namn ?? "-");
    }
    return m;
  }, [synligaPlaner, orgs.data]);

  const lista = useMemo(
    () =>
      [...(risker.data ?? [])].sort(
        (a, b) =>
          (riskvarde(b.sannolikhet, b.konsekvens) ?? -1) -
          (riskvarde(a.sannolikhet, a.konsekvens) ?? -1),
      ),
    [risker.data],
  );

  const [oppen, setOppen] = useState(false);

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOppen((v) => !v)}
          className="flex items-center gap-2 text-left"
        >
          <ChevronRight
            className={`h-4 w-4 text-muted-foreground transition-transform ${oppen ? "rotate-90" : ""}`}
          />
          <div>
            <h3 className="font-sans text-lg font-bold">Registrerade risker · {scopeLabel} ({ar})</h3>
            <p className="text-xs text-muted-foreground">
              {lista.length} {lista.length === 1 ? "risk" : "risker"} ·{" "}
              {oppen ? "dölj listan" : "visa listan"}
            </p>
          </div>
        </button>
        <Link
          to="/intern-kontroll/riskanalys"
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-red hover:underline"
        >
          Se alla i riskanalysen
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {!oppen ? null : lista.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Inga risker registrerade ännu. Klicka på "Registrera ny risk" för att komma igång.
        </div>
      ) : (
        <div className="divide-y divide-border">
          {lista.slice(0, 10).map((r) => {
            const niva = rikstniva(r.sannolikhet, r.konsekvens);
            const v = riskvarde(r.sannolikhet, r.konsekvens);
            return (
              <Link
                key={r.id}
                to="/intern-kontroll/risk/$riskId"
                params={{ riskId: r.id }}
                className="flex items-center gap-3 py-2.5 transition-colors hover:bg-muted/40"
              >
                <span
                  className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded text-xs font-bold text-white"
                  style={{ background: niva ? RISK_NIVA_FARG[niva] : "#999" }}
                  title={niva ? RISK_NIVA_LABEL[niva] : "Ej värderad"}
                >
                  {v ?? "-"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{r.titel}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {r.riskomrade ?? "-"}
                    {r.delomrade ? ` · ${r.delomrade}` : ""}
                    {` · ${riskensHantering(r.ikp_status)}`}
                    {enhetForPlan.get(r.plan_id) ? ` · ${enhetForPlan.get(r.plan_id)}` : ""}
                  </div>
                </div>
                {r.ikp_status === "i_planen" && (
                  <span className="rounded-full bg-brand-burgundy/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-burgundy">
                    IKP
                  </span>
                )}
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            );
          })}
          {lista.length > 10 && (
            <div className="pt-2 text-center text-xs text-muted-foreground">
              +{lista.length - 10} till. De visas i riskanalysen.
            </div>
          )}
        </div>
      )}
    </div>
  );
}


type SplashPhase = "hidden" | "celebration" | "askAgain";

function NyRiskGuide({
  onBack,
  onRegisterAnother,
}: {
  onBack: () => void;
  onRegisterAnother: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const perm = usePermissions();

  const { scope, scopedEnhetIds } = useScope();
  const [step, setStep] = useState(0);
  const [ar, setAr] = useValtAr();
  const [enhetId, setEnhetId] = useState(scope.mode === "enhet" && perm.kanInternkontroll(scope.enhetId) ? scope.enhetId : "");
  const [riskomrade, setRiskomrade] = useState("");
  const [egetOmrade, setEgetOmrade] = useState("");
  const [delomrade, setDelomrade] = useState("");
  const [visaDelomrade, setVisaDelomrade] = useState(false);
  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [orsak, setOrsak] = useState("");
  const [konsekvensBeskr, setKonsekvensBeskr] = useState("");
  const [sannolikhet, setSannolikhet] = useState<number | null>(null);
  const [konsekvens, setKonsekvens] = useState<number | null>(null);
  const [bedMotivering, setBedMotivering] = useState("");
  const [aiBed, setAiBed] = useState<Riskbedomning | null>(null);
  const [malIds, setMalIds] = useState<string[]>([]);
  const [hanteringEnhet, setHanteringEnhet] = useState("");
  const [agare, setAgare] = useState<string | null>(null);
  const [kontroller, setKontroller] = useState<KmUtkast[]>([]);
  const [busy, setBusy] = useState(false);
  const [splash, setSplash] = useState<SplashPhase>("hidden");
  const [savedRiskId, setSavedRiskId] = useState<string | null>(null);

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const profiler = useQuery<Profil[]>({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const mal = useQuery<Verksamhetsmal[]>({
    queryKey: ["mal-for-enhet", enhetId, ar],
    queryFn: async () => {
      const alla = await fetchVerksamhetsmal(ar);
      return malForRisk(alla, enhetId, ar);
    },
    enabled: !!enhetId,
  });

  const valjbara = useMemo(
    () =>
      sorteraHierarkiskt((orgs.data ?? []).filter((o) => inomEnhetsvy(o.id, scopedEnhetIds) && perm.kanInternkontroll(o.id))),
    [orgs.data, perm, scopedEnhetIds],
  );
  useEffect(() => {
    if (!enhetId && scope.mode === "enhet" && valjbara.some((o) => o.id === scope.enhetId)) {
      setEnhetId(scope.enhetId);
    }
  }, [enhetId, scope, valjbara]);

  const behorigheter = useQuery({
    queryKey: ["riskagare-behorighet"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enhet_behorighet")
        .select("user_id, enhet_id, roll, kan_internkontroll");
      if (error) throw error;
      return data ?? [];
    },
  });
  // Möjliga riskägare: chef/vice chef eller Internkontroll-behörighet på enheten
  // eller en överordnad enhet. Enhetens egna personer visas först.
  const riskagareIds = useMemo(() => {
    if (!enhetId) return null;
    const allaOrg = orgs.data ?? [];
    const kedja: string[] = [];
    let cur: string | null | undefined = enhetId;
    while (cur && !kedja.includes(cur)) {
      kedja.push(cur);
      cur = allaOrg.find((o) => o.id === cur)?.parent_id;
    }
    const ids: string[] = [];
    for (const e of kedja) {
      for (const b of behorigheter.data ?? []) {
        if (b.enhet_id !== e) continue;
        if (b.roll !== "enhetschef" && b.roll !== "vice_chef" && !b.kan_internkontroll) continue;
        if (!ids.includes(b.user_id)) ids.push(b.user_id);
      }
    }
    return ids;
  }, [enhetId, orgs.data, behorigheter.data]);

  const valdEnhet = valjbara.find((o) => o.id === enhetId);
  const giltigaMalIds = valdaRiskMal(malIds, mal.data ?? []);
  const valdaMal = (mal.data ?? []).filter((m) => giltigaMalIds.includes(m.id));
  const aiBedGiltig = riskTillrackligtBeskriven({ titel, beskrivning: rikTextTillPlain(beskrivning), orsak: rikTextTillPlain(orsak), konsekvens: rikTextTillPlain(konsekvensBeskr) }) ? aiBed : null;
  const slutgiltigtOmrade = riskomrade === "__eget" ? egetOmrade.trim() : riskomrade;
  const niva = rikstniva(sannolikhet, konsekvens);
  const riskvarde = sannolikhet && konsekvens ? sannolikhet * konsekvens : null;

  const canNext = () => {
    if (step === 0) return !!enhetId;
    if (step === 1) return !!slutgiltigtOmrade;
    if (step === 2) return !!titel.trim();
    if (step === 3) return !kraverMotivering(sannolikhet, konsekvens) || !!bedMotivering.trim();
    return true;
  };

  // Auto-progress splash
  useEffect(() => {
    if (splash === "celebration") {
      const t = setTimeout(() => setSplash("askAgain"), 5000);
      return () => clearTimeout(t);
    }
  }, [splash]);

  const save = async () => {
    if (!user || !enhetId || !titel.trim()) {
      toast.error("Enhet och titel krävs");
      return;
    }
    if (!inomEnhetsvy(enhetId, scopedEnhetIds) || !perm.kanInternkontroll(enhetId)) {
      toast.error("Du saknar internkontrollbehörighet på den valda enheten");
      return;
    }
    setBusy(true);
    try {
      const plan = await skapaEllerHamtaPlan(enhetId, ar);
      const status: RiskStatus = sannolikhet && konsekvens ? "varderad" : "identifierad";
      const { data, error } = await supabase
        .from("risk")
        .insert({
          plan_id: plan.id,
          riskomrade: slutgiltigtOmrade || null,
          delomrade: delomrade.trim() || null,
          titel: titel.trim(),
          beskrivning: beskrivning.trim() || null,
          orsak: orsak.trim() || null,
          konsekvens_beskrivning: konsekvensBeskr.trim() || null,
          sannolikhet,
          konsekvens,
          bedomning_motivering: bedMotivering.trim() || null,
          ai_sannolikhet: aiBedGiltig?.sannolikhet ?? null,
          ai_konsekvens: aiBedGiltig?.konsekvens ?? null,
          ai_bedomning_motivering: aiBedGiltig?.motivering ?? null,
          mal_id: giltigaMalIds[0] ?? null,
          hantering_enhet: hanteringEnhet.trim() || null,
          agare,
          status,
          skapad_av: user.id,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (giltigaMalIds.length) {
        try { await sparaRiskMal(data.id, giltigaMalIds); }
        catch { toast.error("Risken sparades, men alla målkopplingar kunde inte sparas. Öppna risken och kontrollera kopplingarna."); }
      }
      const ifyllda = kontroller.filter((k) => k.namn.trim());
      if (ifyllda.length) {
        const { error: kmErr } = await supabase.from("kontrollmoment").insert(
          ifyllda.map((k) => ({
            risk_id: data.id,
            ...kontrollUtkastTillRad(k),
            status: "aktiv" as const,
            skapad_av: user.id,
          })),
        );
        if (kmErr) toast.error("Risken sparades, men kontrollmomentet kunde inte sparas: " + kmErr.message);
      }
      setSavedRiskId(data.id);
      setSplash("celebration");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setBusy(false);
    }
  };

  const StepIndicator = (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const done = i < step;
        const active = i === step;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => { if (i <= step) setStep(i); }}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
              active && "border-brand-red bg-brand-red text-white",
              done && !active && "border-brand-red/40 bg-brand-red/10 text-brand-red",
              !active && !done && "border-border bg-white text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                active && "bg-white text-brand-red",
                done && !active && "bg-brand-red text-white",
                !active && !done && "bg-muted",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <Icon className="h-4 w-4" />
            <span className="font-sans font-semibold">{s.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div>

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
              Här registrerar du en ny risk, steg för steg.
            </div>
            <p className="mt-1 font-serif text-muted-foreground">
              Du kan hoppa tillbaka till tidigare steg när som helst. Risken sparas först när du
              klickar <b>Registrera risk</b> i sista steget.
            </p>
          </div>
        </div>

        {StepIndicator}

        <Card className="border-border/70">
          <CardContent className="space-y-5 p-6">
            {/* STEG 1: Enhet & år */}
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Vilken enhet gäller risken?</h2>
                  <p className="text-sm text-muted-foreground">
                    Risken registreras på den valda enheten för året.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>Enhet *</Label>
                    <EnhetTreeSelect enheter={valjbara} value={enhetId} onChange={(id) => { setEnhetId(id); setMalIds([]); }} />
                  </div>
                  <div>
                    <Label>År</Label>
                    <Select value={String(ar)} onValueChange={(v) => { setAr(Number(v)); setMalIds([]); }}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <ArSelectItems />
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* STEG 2: Riskområde */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Vilket riskområde tillhör risken?</h2>
                  <p className="text-sm text-muted-foreground">
                    Välj området där risken uppstår, inte där den märks. Passar två, ta det som ligger närmast din enhet. Vi kan flytta risken i beredningen. Om inget passar kan du skriva ett eget område.
                  </p>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {RISKOMRADEN.map((o) => (
                    <RiskomradeKort
                      key={o.namn}
                      omrade={o}
                      vald={o.namn === riskomrade}
                      onValj={() => {
                        setRiskomrade(o.namn);
                        setDelomrade("");
                      }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setRiskomrade("__eget")}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                      riskomrade === "__eget"
                        ? "border-brand-red bg-brand-red/5"
                        : "border-dashed border-border bg-white hover:border-brand-red/40",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                        riskomrade === "__eget" ? "border-brand-red bg-brand-red text-white" : "border-border",
                      )}
                    >
                      {riskomrade === "__eget" && <Check className="h-3 w-3" />}
                    </span>
                    <span className="font-sans text-sm font-semibold text-muted-foreground">
                      Eget riskområde…
                    </span>
                  </button>
                </div>
                {riskomrade === "__eget" && (
                  <div>
                    <Label>Eget riskområde *</Label>
                    <Input
                      value={egetOmrade}
                      onChange={(e) => setEgetOmrade(e.target.value)}
                      placeholder="Skriv namn på riskområdet"
                    />
                  </div>
                )}
                <div className="space-y-3 border-t border-border pt-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="precisera-delomrade"
                      checked={visaDelomrade}
                      onCheckedChange={(checked) => {
                        setVisaDelomrade(checked === true);
                        if (checked !== true) setDelomrade("");
                      }}
                      aria-controls="risk-delomrade"
                      aria-expanded={visaDelomrade}
                      aria-describedby="delomrade-hjalp"
                      className="mt-0.5"
                    />
                    <div>
                      <Label htmlFor="precisera-delomrade" className="cursor-pointer">
                        Vill du precisera risken med ett delområde? (valfritt)
                      </Label>
                      <p id="delomrade-hjalp" className="mt-1 text-xs text-muted-foreground">
                        Du kan gå vidare utan delområde.
                      </p>
                    </div>
                  </div>
                  {visaDelomrade && <div id="risk-delomrade" className="space-y-2">
                  <Label htmlFor="risk-delomrade-text">Delområde (valfritt)</Label>
                  <p className="text-xs text-muted-foreground">
                    Vilken process eller del av verksamheten finns risken i? Välj ett förslag eller
                    skriv eget.
                  </p>
                  {delomradenFor(riskomrade).length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {delomradenFor(riskomrade).map((d) => {
                        const on = d === delomrade;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDelomrade(on ? "" : d)}
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                              on
                                ? "border-brand-red bg-brand-red text-white"
                                : "border-border bg-white text-muted-foreground hover:border-brand-red/40 hover:text-foreground",
                            )}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <Input
                    id="risk-delomrade-text"
                    value={delomrade}
                    onChange={(e) => setDelomrade(e.target.value)}
                    placeholder={
                      riskomrade && riskomrade !== "__eget"
                        ? "Eller skriv ett eget delområde…"
                        : "t.ex. Upphandling & inköp"
                    }
                    className="bg-white"
                  />
                  </div>}
                </div>
              </div>
            )}

            {/* STEG 3: Risken */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Beskriv risken</h2>
                  <p className="text-sm text-muted-foreground">
                    Tre korta svar räcker. Börja med vad som kan hända.
                  </p>
                </div>
                {valdEnhet && slutgiltigtOmrade && (
                  <div className="rounded-lg border-l-4 border-brand-red bg-muted/40 p-3 text-sm">
                    <span className="font-semibold">{valdEnhet.namn}</span>
                    <span className="text-muted-foreground"> · {slutgiltigtOmrade}</span>
                    {delomrade && <span className="text-muted-foreground"> · {delomrade}</span>}
                  </div>
                )}
                <div>
                  <Label>Titel *</Label>
                  <Input
                    value={titel}
                    onChange={(e) => setTitel(e.target.value)}
                    placeholder="Kort namn, till exempel Missade besiktningar"
                  />
                </div>
                <div>
                  <Label>Vad kan hända?</Label>
                  <RichText
                    rows={3}
                    value={beskrivning}
                    onChange={(e) => setBeskrivning(e.target.value)}
                    placeholder="Beskriv händelsen. Exempel: Lagstadgade besiktningar missas."
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Skriv händelsen, inte orsaken. Det som redan har hänt är ingen risk, det ska åtgärdas.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>Varför skulle det kunna hända?</Label>
                    <RichText
                      rows={3}
                      value={orsak}
                      onChange={(e) => setOrsak(e.target.value)}
                      placeholder="Exempel: Bevakningen sköts manuellt av en person."
                    />
                  </div>
                  <div>
                    <Label>Vad blir följden?</Label>
                    <RichText
                      rows={3}
                      value={konsekvensBeskr}
                      onChange={(e) => setKonsekvensBeskr(e.target.value)}
                      placeholder="Exempel: Personskada, föreläggande och kostnader för akuta åtgärder."
                    />
                  </div>
                </div>
                <div>
                  <Label>Riskägare (valfritt)</Label>
                  <AnsvarigPicker
                    value={
                      (profiler.data ?? []).find((p) => p.id === agare)?.namn ||
                      (profiler.data ?? []).find((p) => p.id === agare)?.epost ||
                      ""
                    }
                    onChange={(namn) => { if (!namn) setAgare(null); }}
                    onChangeId={(id) => setAgare(id)}
                    enhetId={enhetId || null}
                    placeholder="Sök och välj riskägare…"
                    tillatnaIds={riskagareIds}
                    tomText="Ingen träff. Riskägare kan vara chef, vice chef eller person med behörigheten Internkontroll."
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Riskägaren håller risken under uppsikt och ser till att den hanteras, även om den inte kommer med i internkontrollplanen. Här visas chefer och personer med behörigheten Internkontroll.
                  </p>
                </div>
                <RiskMalVal mal={mal.data ?? []} value={giltigaMalIds} onChange={setMalIds} loading={mal.isPending} error={mal.isError} risk={enhetId ? { enhetId, ar, titel, riskomrade: slutgiltigtOmrade || undefined, beskrivning, orsak, konsekvens: konsekvensBeskr } : undefined} />
              </div>
            )}

            {/* STEG 4: Värdering */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Värdera risken</h2>
                  <p className="text-sm text-muted-foreground">
                    Bedöm läget som det är i dag, med de rutiner vi redan har. Välj sannolikhet och konsekvens på skalan 1 till 4. Du kan hoppa över steget och bedöma senare.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>Sannolikhet (1-4)</Label>
                    <Select
                      value={sannolikhet ? String(sannolikhet) : "__none"}
                      onValueChange={(v) => setSannolikhet(v === "__none" ? null : Number(v))}
                    >
                      <SelectTrigger><SelectValue placeholder="Ej bedömd" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">Ej bedömd</SelectItem>
                        {[1, 2, 3, 4].map((n) => (<SelectItem key={n} value={String(n)} description={SANNOLIKHET_SKALA[n].beskrivning}>{n} {SANNOLIKHET_SKALA[n].namn}</SelectItem>))}
                      </SelectContent>
                    </Select>
                    {sannolikhet ? <p className="mt-1.5 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground"><span className="font-medium text-foreground">{SANNOLIKHET_SKALA[sannolikhet].namn}:</span> {SANNOLIKHET_SKALA[sannolikhet].beskrivning}</p> : null}
                  </div>
                  <div>
                    <Label>Konsekvens (1-4)</Label>
                    <Select
                      value={konsekvens ? String(konsekvens) : "__none"}
                      onValueChange={(v) => setKonsekvens(v === "__none" ? null : Number(v))}
                    >
                      <SelectTrigger><SelectValue placeholder="Ej bedömd" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">Ej bedömd</SelectItem>
                        {[1, 2, 3, 4].map((n) => (<SelectItem key={n} value={String(n)} description={KONSEKVENS_SKALA[n].beskrivning}>{n} {KONSEKVENS_SKALA[n].namn}</SelectItem>))}
                      </SelectContent>
                    </Select>
                    {konsekvens ? <p className="mt-1.5 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground"><span className="font-medium text-foreground">{KONSEKVENS_SKALA[konsekvens].namn}:</span> {KONSEKVENS_SKALA[konsekvens].beskrivning}</p> : null}
                  </div>
                </div>
                {niva && riskvarde && (
                  <div
                    className="flex items-center gap-3 rounded-lg border-l-4 p-4"
                    style={{ borderLeftColor: RISK_NIVA_FARG[niva], background: `${RISK_NIVA_FARG[niva]}12` }}
                  >
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-bold text-white"
                      style={{ background: RISK_NIVA_FARG[niva] }}
                    >
                      {riskvarde}
                    </span>
                    <div>
                      <div className="font-sans text-lg font-bold">
                        {RISK_NIVA_LABEL[niva]} risk
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Sannolikhet {sannolikhet} × Konsekvens {konsekvens} = riskvärde {riskvarde}
                      </div>
                    </div>
                  </div>
                )}
                {kraverMotivering(sannolikhet, konsekvens) && (
                  <div className="space-y-1.5 rounded-lg border border-org-yellow/60 bg-org-yellow/10 p-4">
                    <Label htmlFor="bed-motivering">Varför är risken inte högre? *</Label>
                    <p className="text-xs text-muted-foreground">Riskvärdet ligger nära gränsen för internkontrollplanen. Skriv en eller två meningar om vad som gör att ni bedömer risken så här, till exempel vilka rutiner som redan finns.</p>
                    <textarea id="bed-motivering" rows={3} value={bedMotivering} onChange={(e) => setBedMotivering(e.target.value)} className="w-full rounded-md border border-input bg-card p-2 text-sm" />
                  </div>
                )}
                <RiskAndraBedomning
                  enhetId={enhetId}
                  risk={{ titel, riskomrade: slutgiltigtOmrade, beskrivning, orsak, konsekvens: konsekvensBeskr }}
                  sannolikhet={sannolikhet}
                  konsekvens={konsekvens}
                  bedomning={aiBed}
                  onBedomning={setAiBed}
                />
              </div>
            )}

            {/* STEG 6: Sammanfattning */}
            {step === 4 && (
              <KontrollSteg
                hantering={hanteringEnhet}
                onHantering={setHanteringEnhet}
                kontroller={kontroller}
                setKontroller={setKontroller}
                riskvarde={riskvarde}
                enhetId={enhetId}
                profiler={profiler.data ?? []}
                risk={{ titel, riskomrade: slutgiltigtOmrade, beskrivning, orsak, konsekvens: konsekvensBeskr, sannolikhet, konsekvensVarde: konsekvens }}
              />
            )}

            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-sans text-xl font-bold">Sammanfattning av risk</h2>
                  <p className="text-sm text-muted-foreground">
                    Kontrollera att allt stämmer innan du registrerar risken.
                  </p>
                </div>

                {/* Rubrikband */}
                <div className="rounded-lg border-l-4 border-brand-red bg-muted/40 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-brand-red">
                    {slutgiltigtOmrade || "Riskområde saknas"}
                    {delomrade && <span className="text-muted-foreground"> · {delomrade}</span>}
                  </div>
                  <div className="mt-1 font-sans text-2xl font-extrabold">
                    {titel || <span className="text-muted-foreground">Titel saknas</span>}
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    {valdEnhet?.namn ?? "-"} · {ar}
                  </div>
                </div>

                {/* Värdering + IKP-badge */}
                <div className="grid gap-3 md:grid-cols-2">
                  <div
                    className="flex items-center gap-3 rounded-lg border p-4"
                    style={
                      niva
                        ? { borderLeftWidth: 4, borderLeftColor: RISK_NIVA_FARG[niva], background: `${RISK_NIVA_FARG[niva]}0d` }
                        : undefined
                    }
                  >
                    {niva ? (
                      <>
                        <span
                          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-bold text-white text-xl"
                          style={{ background: RISK_NIVA_FARG[niva] }}
                        >
                          {riskvarde}
                        </span>
                        <div>
                          <div className="font-sans text-lg font-bold">{RISK_NIVA_LABEL[niva]} risk</div>
                          <div className="text-xs text-muted-foreground">
                            S {sannolikhet} × K {konsekvens} = {riskvarde}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-muted-foreground">Värdering ej gjord</div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <ListChecks className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="font-sans text-lg font-bold">Nästa steg: beredning och förslag till styrelsen</div>
                      <div className="mt-1 text-sm text-muted-foreground">
                        Risken sparas hos er. Internkontrollansvarig bereder risken och tar själv eller tillsammans med ledningsgruppen fram förslag till styrelsen, som beslutar vilka risker som ingår i internkontrollplanen.
                      </div>
                      <div className="mt-2 text-sm text-muted-foreground">
                        Oavsett beslut finns risken kvar hos enheten, och riskägaren håller den under uppsikt.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Detaljer */}
                <div className="grid gap-4 rounded-lg border border-border bg-white p-4 md:grid-cols-2">
                  <SumRow
                    label="Riskägare"
                    value={
                      (profiler.data ?? []).find((p) => p.id === agare)?.namn ||
                      (profiler.data ?? []).find((p) => p.id === agare)?.epost ||
                      "-"
                    }
                  />
                  <SumRow label="Status vid registrering" value={niva ? "Värderad" : "Identifierad"} />
                  <SumRow className="md:col-span-2" label="Verksamhetsmål som risken kan påverka" value={valdaMal.map((m) => m.titel).join("\n") || "Ingen målkoppling"} multiline />
                  <SumRow className="md:col-span-2" label="Enhetens hantering" value={hanteringEnhet || "Ingen beskrivning ännu. Kan läggas till på riskens sida."} multiline />
                  <SumRow
                    className="md:col-span-2"
                    label="Vad kan hända?"
                    value={beskrivning || "-"}
                    multiline
                  />
                  <SumRow label="Varför skulle det kunna hända?" value={orsak || "-"} multiline />
                  <SumRow label="Vad blir följden?" value={konsekvensBeskr || "-"} multiline />
                </div>

                <div className="space-y-4">
                  <h3 className="font-sans font-semibold">Kontrollmoment</h3>
                  {kontroller.filter((k) => k.namn.trim()).map((k, i) => (
                    <div key={k.key} className="space-y-3 border-l-2 border-border pl-4">
                      <SumRow label={`Kontrollmoment ${i + 1}`} value={`${k.namn.trim()} (${FREKVENS_LABEL[k.frekvens]})`} />
                      {rikTextTillPlain(k.beskrivning).trim() && <SumRow label="Beskrivning" value={k.beskrivning} multiline />}
                      {rikTextTillPlain(k.metod).trim() && <SumRow label="Metod / instruktion" value={k.metod} multiline />}
                    </div>
                  ))}
                  {!kontroller.some((k) => k.namn.trim()) && <p className="text-sm text-muted-foreground">Inga ännu. De kan läggas till senare.</p>}
                </div>
              </div>
            )}

            {/* Navigering */}
            <div className="flex items-center justify-between border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0 || busy}
              >
                <ArrowLeft className="mr-1 h-4 w-4" />
                Föregående
              </Button>
              {step < STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canNext()}
                >
                  Nästa
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={save} disabled={busy || !titel.trim() || !enhetId}>
                  <Save className="mr-1.5 h-4 w-4" />
                  {busy ? "Sparar…" : "Registrera risk"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Splash efter sparning */}
      {splash !== "hidden" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          {splash === "celebration" ? (
            <div className="animate-in fade-in zoom-in-95 duration-300 flex flex-col items-center gap-4 rounded-3xl bg-white px-12 py-10 shadow-2xl">
              <div className="relative">
                <div className="absolute inset-0 animate-ping rounded-full bg-brand-red/30" />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-brand-red to-brand-red/70 text-white shadow-lg">
                  <PartyPopper className="h-12 w-12" />
                </div>
              </div>
              <div className="text-center">
                <div className="font-hand text-4xl text-brand-red">Snyggt jobbat!</div>
                <div className="mt-1 font-sans text-lg font-semibold">Risken är registrerad</div>
              </div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Sparkles className="h-4 w-4 text-brand-red" />
                Tack för att du bidrar till bättre intern kontroll
              </div>
            </div>
          ) : (
            <div className="animate-in fade-in zoom-in-95 duration-300 w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
              <h3 className="font-sans text-2xl font-bold">Vill du registrera en ny risk?</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Du kan fortsätta registrera fler risker eller gå tillbaka till översikten.
              </p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSplash("hidden");
                    if (savedRiskId) {
                      navigate({
                        to: "/intern-kontroll/risk/$riskId",
                        params: { riskId: savedRiskId },
                      });
                    } else {
                      onBack();
                    }
                  }}
                >
                  Nej, visa risken
                </Button>
                <Button
                  onClick={() => {
                    setSplash("hidden");
                    onRegisterAnother();
                  }}
                >
                  Ja, registrera ny risk
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function SumRow({
  label,
  value,
  className,
  multiline = false,
}: {
  label: string;
  value: string;
  className?: string;
  multiline?: boolean;
}) {
  return (
    <div className={className}>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      {multiline ? (
        <RikTextVisning text={value} className="mt-0.5 text-sm font-medium" />
      ) : (
        <div className="mt-0.5 text-sm font-medium">{value}</div>
      )}
    </div>
  );
}


type KmUtkast = KontrollUtkast;

function KontrollSteg({
  kontroller, setKontroller, riskvarde, enhetId, profiler, risk, hantering, onHantering,
}: {
  hantering: string;
  onHantering: (value: string) => void;
  risk: { titel: string; riskomrade: string; beskrivning: string; orsak: string; konsekvens: string; sannolikhet: number | null; konsekvensVarde: number | null };
  kontroller: KmUtkast[];
  setKontroller: (f: (k: KmUtkast[]) => KmUtkast[]) => void;
  riskvarde: number | null;
  enhetId: string;
  profiler: Profil[];
}) {
  const hog = riskvarde != null && riskvarde > PLANGRANS_RISKVARDE;
  const ansvarigaIds = [...new Set(kontroller.map((k) => k.ansvarig).filter(Boolean) as string[])];
  const behorighet = useQuery({
    queryKey: ["km-ansvarig-behorighet", enhetId, ansvarigaIds.join(",")],
    enabled: !!enhetId && ansvarigaIds.length > 0,
    queryFn: async () => {
      const res: Record<string, boolean> = {};
      for (const id of ansvarigaIds) {
        const { data } = await supabase.rpc("kan_internkontroll", { _user_id: id, _enhet_id: enhetId });
        res[id] = !!data;
      }
      return res;
    },
  });
  const lagg = () =>
    setKontroller((k) => [...k, nyttKontrollUtkast()]);
  const uppd = (key: string, patch: Partial<KmUtkast>) =>
    setKontroller((k) => k.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-xl font-bold">Hur hanterar ni risken i enheten?</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          Risken behöver hanteras även om den inte tas med i internkontrollplanen. Beskriv gärna era rutiner eller åtgärder redan nu. Du kan också komplettera senare.
        </p>
      </div>
      <div className="space-y-2">
        <Label>Enhetens hantering (valfritt)</Label>
        <RichText rows={4} value={hantering} onChange={(e) => onHantering(e.target.value)} placeholder="Hur håller ni risken under uppsikt? Vilka rutiner eller åtgärder minskar den, och när stämmer ni av läget?" />
      </div>
      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="font-sans text-lg font-bold">Kontrollmoment (valfritt)</h3>
        <p className="max-w-prose text-sm text-muted-foreground">Lägg till en kontroll när ni vet vad som ska kontrolleras. Välj kontrollansvarig när ni bestämt vem som ska genomföra den. Sparade kontroller kan användas i enheten direkt; de blir inte automatiskt en del av internkontrollplanen.</p>
      </div>
      {riskvarde != null && (
        <div className={hog ? "rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm" : "rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground"}>
          {hog
            ? <>Riskvärdet är <b>{riskvarde}</b>, en hög risk. Lägg gärna in hur den ska kontrolleras.</>
            : <>Riskvärdet är {riskvarde}. Det går bra att hoppa över det här steget.</>}
        </div>
      )}
      <KontrollForslagPanel
        enhetId={enhetId}
        risk={risk}
        onValj={(nya) =>
          setKontroller((all) => [
            ...all.filter((x) => x.namn.trim() || x.beskrivning.trim() || x.metod.trim() || x.ansvarig),
            ...nya,
          ])
        }
      />
      {kontroller.map((k, i) => {
        const p = profiler.find((x) => x.id === k.ansvarig);
        const saknar = k.ansvarig && behorighet.data && behorighet.data[k.ansvarig] === false;
        return (
          <div key={k.key} className="rounded-lg border border-border bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-sans text-sm font-semibold">Kontrollmoment {i + 1}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setKontroller((all) => all.filter((x) => x.key !== k.key))}>
                <Trash2 className="h-4 w-4" /> Ta bort
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label>Vad ska kontrolleras? *</Label>
                <Input value={k.namn} onChange={(e) => uppd(k.key, { namn: e.target.value })} placeholder="T.ex. Stickprov på attesterade fakturor" />
              </div>
              <div className="md:col-span-2">
                <Label>Beskrivning (valfritt)</Label>
                <RichText rows={3} value={k.beskrivning} onChange={(e) => uppd(k.key, { beskrivning: e.target.value })} placeholder="Vad ska granskas och vad ska kontrollen säkerställa?" />
              </div>
              <div className="md:col-span-2">
                <Label>Metod / instruktion (valfritt)</Label>
                <RichText rows={3} value={k.metod} onChange={(e) => uppd(k.key, { metod: e.target.value })} placeholder="Hur ska kontrollen genomföras steg för steg?" />
              </div>
              <div>
                <Label>Hur ofta?</Label>
                <Select value={k.frekvens} onValueChange={(v) => uppd(k.key, { frekvens: v as KontrollmomentFrekvens })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(FREKVENS_LABEL).map(([v, l]) => (<SelectItem key={v} value={v}>{l}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Kontrollansvarig</Label>
                <AnsvarigPicker
                  value={p?.namn || p?.epost || ""}
                  onChange={(namn) => { if (!namn) uppd(k.key, { ansvarig: null }); }}
                  onChangeId={(id) => uppd(k.key, { ansvarig: id })}
                  enhetId={enhetId || null}
                  placeholder="Sök och välj kontrollansvarig…"
                />
                <p className="mt-1 text-xs text-muted-foreground">Kan lämnas tomt tills ni har bestämt vem som genomför kontrollen.</p>
                {saknar && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Personen saknar bocken "Får arbeta med internkontroll på enheten" och kan inte registrera att kontrollen är utförd. Chefen sätter den i Mitt team.
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={lagg}>
        <Plus className="h-4 w-4" /> {kontroller.length ? "Lägg till ytterligare kontrollmoment" : "Lägg till kontrollmoment"}
      </Button>
    </div>
  );
}

function RiskIngress() {
  const [oppen, setOppen] = useState(false);
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-sans text-xl font-bold">Vilka risker ser du i din verksamhet?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          En risk är något som kan hända och som gör att vi inte når våra mål, bryter mot regler eller tappar förtroende. Du känner din verksamhet bäst, därför börjar arbetet hos dig.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Riskägaren håller risken under uppsikt i enheten. Internkontrollansvarig bedömer vilka risker som ska tas med i internkontrollplanen, genom eget beslut eller förslag till ledningsgruppen.
        </p>
      </div>
      <Collapsible open={oppen} onOpenChange={setOppen} className="overflow-hidden rounded-lg border border-border bg-card">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="flex h-auto min-h-14 w-full justify-between gap-4 rounded-none px-5 py-4 text-left sm:px-8">
            <span className="flex items-center gap-3 text-base font-bold">
              <Info className="h-5 w-5 shrink-0 text-brand-teal" aria-hidden="true" />
              Så tänker du
            </span>
            <ChevronRight className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", oppen && "rotate-90")} aria-hidden="true" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="border-t border-border text-base leading-relaxed">
          <div className="px-5 py-6 sm:px-8">
            <h3 className="text-lg font-bold">Börja i uppdraget</h3>
            <p className="mt-2 max-w-3xl text-muted-foreground">Vad ska din enhet leverera i år? Vad skulle kunna stoppa det?</p>
          </div>
          <div className="grid gap-8 border-t border-border px-5 py-6 sm:px-8 lg:grid-cols-2 lg:gap-12">
          <section>
            <h3 className="mb-4 text-lg font-bold">Frågor som hjälper</h3>
            <ul className="list-disc space-y-3 pl-5 marker:text-brand-teal">
              <li>Vad har gått fel, eller nästan gått fel, det senaste året?</li>
              <li>Vad är vi beroende av? En nyckelperson, ett system, en leverantör.</li>
              <li>Var hanterar vi pengar, avtal, personuppgifter eller beslut som påverkar hyresgäster?</li>
              <li>Vilka regler och krav måste vi följa, och hur vet vi att vi gör det?</li>
              <li>Vad förändras i år? Ny organisation, nya system, nya krav.</li>
              <li>Var skulle ett fel kunna pågå länge utan att någon märker det?</li>
              <li>Var finns det utrymme för fusk, jäv eller att någon gynnar sig själv?</li>
            </ul>
          </section>
          <section className="border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <h3 className="mb-4 text-lg font-bold">Det här är inte en risk</h3>
            <ul className="list-disc space-y-4 pl-5 marker:text-muted-foreground">
              <li>En åtgärd, till exempel "vi behöver ett nytt system". Fråga dig vad som händer om vi inte gör det. Svaret är risken.</li>
              <li>Ett mål med "inte" framför, till exempel "vi når inte kundnöjdheten". Fråga dig vad som skulle orsaka det.</li>
              <li>Något som redan har hänt. Det ska åtgärdas, inte bevakas.</li>
            </ul>
          </section>
          </div>
          <section className="border-y border-border bg-brand-teal/5 px-5 py-6 sm:px-8">
            <h3 className="text-lg font-bold">Tre frågor ger en bra risk</h3>
            <p className="mt-1 text-sm text-muted-foreground">Exempel: lagstadgade besiktningar</p>
            <ol className="mt-5 grid gap-6 lg:grid-cols-3 lg:gap-8">
              {[
                { rubrik: "Vad kan hända?", text: "Lagstadgade besiktningar missas." },
                { rubrik: "Varför skulle det kunna hända?", text: "Bevakningen sköts manuellt av en person." },
                { rubrik: "Vad blir följden?", text: "Personskada, föreläggande och kostnader för akuta åtgärder." },
              ].map((fraga, index) => (
                <li key={fraga.rubrik} className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-teal text-primary-foreground text-sm font-bold" aria-hidden="true">{index + 1}</span>
                  <div>
                    <h4 className="font-bold">{fraga.rubrik}</h4>
                    <p className="mt-2">{fraga.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <div className="grid gap-6 px-5 py-6 sm:px-8 lg:grid-cols-2 lg:gap-12">
            <section className="space-y-5">
              <div>
                <h3 className="font-bold">Bedöm som det är i dag</h3>
                <p className="mt-2 text-muted-foreground">Sätt sannolikhet och konsekvens utifrån läget just nu, med de rutiner vi redan har. Bedöm ärligt, inte försiktigt.</p>
              </div>
              <div>
                <h3 className="font-bold">Ta med det du ser</h3>
                <p className="mt-2 text-muted-foreground">Ta med det du faktiskt ser som en risk. Sorteringen gör vi sen.</p>
              </div>
            </section>
            <section>
              <h3 className="font-bold">Vad händer sen?</h3>
              <p className="mt-2 text-muted-foreground">Internkontrollansvarig går igenom alla risker och hör av sig om något är oklart. Internkontrollansvarig fattar beslut eller lyfter risken till ledningsgruppen. Beslutet visas på riskens sida.</p>
              <p className="mt-3 text-muted-foreground">Riskägaren ansvarar för att risken hanteras även om den inte tas med i planen.</p>
            </section>
          </div>
          <p className="border-t border-border px-5 py-4 text-sm font-medium text-brand-teal sm:px-8">Att registrera en risk är inte att erkänna ett fel. Det visar att du har koll.</p>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function RiskomradeKort({ omrade, vald, onValj }: { omrade: Riskomrade; vald: boolean; onValj: () => void }) {
  const [oppen, setOppen] = useState(false);
  const panelId = `riskomrade-exempel-${omrade.namn.replace(/[^a-zA-Z0-9]/g, "-")}`;
  return (
    <div
      className={cn(
        "rounded-lg border transition-colors",
        vald ? "border-brand-red bg-brand-red/5" : "border-border bg-white hover:border-brand-red/40",
      )}
    >
      <button type="button" onClick={onValj} aria-pressed={vald} className="flex w-full items-start gap-3 p-3 pb-1 text-left">
        <span
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
            vald ? "border-brand-red bg-brand-red text-white" : "border-border",
          )}
        >
          {vald && <Check className="h-3 w-3" />}
        </span>
        <span className="min-w-0">
          <span className="block font-sans text-sm font-semibold">{omrade.namn}</span>
          <span className="block text-xs text-muted-foreground">{omrade.beskrivning}</span>
        </span>
      </button>
      <div className="px-3 pb-2 pl-11">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={panelId}
          onClick={() => setOppen((v) => !v)}
          className="text-xs font-medium text-brand-red underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          {oppen ? "Dölj exempel" : "Visa exempel"}
        </button>
        {oppen && (
          <div id={panelId} className="mt-2 space-y-1.5 rounded-md bg-muted/50 p-2.5 text-xs leading-relaxed">
            <p>
              <span className="font-semibold">Hit hör till exempel: </span>
              {omrade.delomraden.join(", ")}
            </p>
            <p>
              <span className="font-semibold">En typisk risk: </span>
              {omrade.exempel}
            </p>
            {omrade.horInteHit && (
              <p>
                <span className="font-semibold">Hör inte hit: </span>
                {omrade.horInteHit}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
