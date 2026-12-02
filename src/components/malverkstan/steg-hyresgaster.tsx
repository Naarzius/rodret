import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useScope } from "@/lib/scope-context";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import {
  uppdateraSession, standardOmradeForEnhet, HELA_ORG,
  type Planeringssession, type HyresgastFokus,
} from "@/lib/malverkstan";
import { analyseraHyresgaster, type HyresgastAnalys } from "@/lib/survey.functions";
import { FragaEnkaten } from "@/components/malverkstan/enkat-underlag";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageSquareQuote, RefreshCw, Sparkles, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const GOR_SA_HAR = [
  "Hämta vad hyresgästerna i ert område säger. Rodret läser hyresgästenkäten från Enkätkällan.",
  "Läs sammanfattningen högt och prata om den: känner ni igen er?",
  "Bocka i de punkter ni vill ta med. De blir underlag när ni formulerar målen.",
];

export function StegHyresgaster({
  session,
  enhetNamn,
  kanRedigera,
}: {
  session: Planeringssession;
  enhetNamn: string;
  kanRedigera: boolean;
}) {
  const qc = useQueryClient();
  const analysFn = useServerFn(analyseraHyresgaster);
  const { scope, orgs } = useScope();
  // Förvalt: enheten man står på i organisationsträdet ("Vy för"), annars verkstadens enhet.
  const [valdEnhetId, setValdEnhetId] = useState<string>(
    session.hyresgast_analys?.enhetId ?? (scope.mode === "enhet" ? scope.enhetId : session.enhet_id) ?? "",
  );
  useEffect(() => {
    if (!session.hyresgast_analys?.enhetId && scope.mode === "enhet" && scope.enhetId) setValdEnhetId(scope.enhetId);
  }, [scope, session.hyresgast_analys?.enhetId]);
  const { data: profiler = [] } = useQuery({
    queryKey: ["enhet-omradesprofil-namn"],
    queryFn: async () => {
      const { data } = await supabase.from("enhet_omradesprofil").select("enhet_id, omradesnamn");
      return (data ?? []) as { enhet_id: string; omradesnamn: string }[];
    },
  });
  const sorteradeEnheter = useMemo(() => [...orgs].sort((a, b) => a.namn.localeCompare(b.namn, "sv")), [orgs]);
  const valdEnhet = orgs.find((o) => o.id === valdEnhetId);
  const valdEnhetNamn = valdEnhet?.namn ?? enhetNamn;
  // Enkätområdet följer enheten: uppåt i trädet till ett förvaltningsområde, annars Hela organisationen.
  const omrade = useMemo(() => {
    const profil = new Map(profiler.map((p) => [p.enhet_id, p.omradesnamn]));
    let cur: string | null = valdEnhetId || null;
    for (let i = 0; cur && i < 10; i++) {
      const o = orgs.find((x) => x.id === cur);
      const traff = profil.get(cur) ?? (o ? standardOmradeForEnhet(o.namn) : null);
      if (traff && traff !== HELA_ORG) return traff;
      cur = o?.parent_id ?? null;
    }
    return HELA_ORG;
  }, [valdEnhetId, orgs, profiler]);
  const [analys, setAnalys] = useState<HyresgastAnalys | null>(
    session.hyresgast_analys
      ? { ok: true, nyckeltal: [], planMal: [], enhetsKopplingar: [], ...session.hyresgast_analys }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [flerBusy, setFlerBusy] = useState(false);
  const [flerMeddelande, setFlerMeddelande] = useState("");
  const [flik, setFlik] = useState("sager");
  const valda = session.hyresgast_fokus ?? [];

  const spara = async (patch: Parameters<typeof uppdateraSession>[1]) => {
    try {
      await uppdateraSession(session.id, patch);
      qc.invalidateQueries({ queryKey: ["malverkstan-session", session.id] });
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined });
    }
  };

  const hamta = async () => {
    if (!valdEnhetId) return toast.error("Välj enhet");
    setBusy(true);
    setFlerMeddelande("");
    try {
      const res = await analysFn({ data: { enhetNamn: valdEnhetNamn, enhetId: valdEnhetId, omrade } });
      setAnalys(res);
      spara({
        hyresgast_omrade: omrade,
        ...(res.ok ? {
              hyresgast_analys: {
                sammanfattning: res.sammanfattning,
                period: res.period,
                fokus: res.fokus,
                nyckeltal: res.nyckeltal,
                planMal: res.planMal,
                enhetsKopplingar: res.enhetsKopplingar,
                enhetNamn: valdEnhetNamn,
                enhetId: valdEnhetId,
                valdaNyckeltal: (session.hyresgast_analys?.valdaNyckeltal ?? []).filter((v) => res.nyckeltal.some((n) => n.fraga === v)),
                valdaPlan: (session.hyresgast_analys?.valdaPlan ?? []).filter((v) => res.planMal.some((n) => n.mal === v)),
              },
            } : {}),
      });
    } catch (e) {
      toast.error("Det gick inte att hämta", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const hamtaFler = async () => {
    if (!analys?.ok) return;
    setFlerBusy(true);
    setFlerMeddelande("");
    try {
      const res = await analysFn({ data: {
        enhetNamn: session.hyresgast_analys?.enhetNamn ?? enhetNamn,
        enhetId: session.hyresgast_analys?.enhetId ?? session.enhet_id,
        omrade: session.hyresgast_omrade ?? omrade,
        befintligaTeman: [...analys.fokus, ...valda].map((f) => f.titel),
      } });
      if (!res.ok) { toast.error("Kunde inte hämta fler teman", { description: res.fel }); return; }
      if (res.fokus.length === 0) {
        setFlerMeddelande("Enkäten gav inga fler tydligt skilda teman för er enhet. Ni kan ställa en egen fråga för att fördjupa er.");
        return;
      }
      const fokus = [...analys.fokus, ...res.fokus];
      setAnalys({ ...analys, fokus });
      await spara({ hyresgast_analys: {
        ...session.hyresgast_analys,
        sammanfattning: analys.sammanfattning, period: analys.period,
        nyckeltal: analys.nyckeltal, planMal: analys.planMal,
        enhetsKopplingar: analys.enhetsKopplingar, fokus,
      } });
      setFlerMeddelande(`${res.fokus.length} nya teman tillagda. Era tidigare val finns kvar.`);
    } catch (e) {
      toast.error("Kunde inte hämta fler teman", { description: e instanceof Error ? e.message : undefined });
    } finally { setFlerBusy(false); }
  };

  const arVald = (f: HyresgastFokus) => valda.some((v) => v.titel === f.titel);
  const vaxla = (f: HyresgastFokus) =>
    spara({ hyresgast_fokus: arVald(f) ? valda.filter((v) => v.titel !== f.titel) : [...valda, f] });

  const visade: HyresgastFokus[] = analys?.ok
    ? [...analys.fokus, ...valda.filter((v) => !analys.fokus.some((f) => f.titel === v.titel))]
    : valda;

  return (
    <div className="space-y-6">
      <StegIntro steg={6} gorSaHar={GOR_SA_HAR} />

      {!analys && !omrade && (
        <div className="rounded-xl border-l-4 border-brand-teal bg-brand-teal/[0.05] p-5">
          <div className="font-sans text-base font-bold">Er enhet möter kanske inte hyresgästerna direkt</div>
          <p className="mt-1 max-w-3xl font-serif text-sm leading-relaxed text-muted-foreground">
            Då kan ni ställa samma fråga om dem ni levererar till. Prata en stund tillsammans:
          </p>
          <ol className="mt-3 max-w-3xl list-decimal space-y-1.5 pl-5 font-serif text-sm leading-relaxed">
            <li>Vilka är era kunder? Till exempel andra enheter, chefer eller hela Organisationen.</li>
            <li>Vad skulle de säga fungerar bra med er, och vad skaver?</li>
            <li>Vad behöver de av er för att hyresgästerna ska få det bättre?</li>
          </ol>
          <p className="mt-3 font-serif text-sm text-muted-foreground">
            Vill ni ändå se vad hyresgästerna säger, välj "Hela organisationen" nedan. Annars kan ni gå vidare till nästa steg.
          </p>
        </div>
      )}

      {kanRedigera && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-muted/25 p-4">
          <div className="min-w-56">
            <div className="mb-1 font-sans text-sm font-semibold">Enhet</div>
            <Select value={valdEnhetId} onValueChange={setValdEnhetId}>
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="Välj enhet" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {sorteradeEnheter.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.namn}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="mt-1 font-serif text-xs text-muted-foreground">Enkät: {omrade === HELA_ORG ? "Hela organisationen" : omrade}</div>
          </div>
          <Button size="lg" onClick={hamta} disabled={busy || flerBusy}>
            {analys ? <RefreshCw className="mr-1.5 h-4 w-4" /> : <MessageSquareQuote className="mr-1.5 h-4 w-4" />}
            {busy ? "Hämtar och läser enkäten…" : analys ? "Hämta igen" : "Hämta vad hyresgästerna säger"}
          </Button>
        </div>
      )}

      {analys && !analys.ok && (
        <div className="rounded-lg border-l-4 border-status-yellow bg-status-yellow-bg p-4 font-serif text-sm">
          <div className="font-sans font-bold">{analys.fel}</div>
          {analys.saknarKoppling && (
            <p className="mt-1">
              Rodret behöver få läsa hyresgästenkäten från Enkätkällan. Tills kopplingen är klar kan ni öppna
              Enkätkällan och titta på Kundenkäten för ert område tillsammans.
            </p>
          )}
        </div>
      )}

      <div className="space-y-1 border-l-4 border-brand-teal pl-4">
        <h3 className="font-sans text-sm font-semibold">Enkätunderlag: {session.hyresgast_omrade ?? omrade}</h3>
        <p className="font-serif text-sm text-muted-foreground">
          {(session.hyresgast_omrade ?? omrade) === HELA_ORG
            ? "Ni ser hyresgästernas svar från Organisationen:s förvaltningsområden, inte resultat för er egen enhet."
            : "Ni ser hyresgästernas svar för förvaltningsområdet, inte en separat mätning av er enhet."}
          {" "}Vad kan {session.hyresgast_analys?.enhetNamn ?? enhetNamn} bidra med genom sitt uppdrag, direkt eller tillsammans med andra?
        </p>
      </div>

      <Tabs value={flik} onValueChange={setFlik} className="space-y-4">
        <TabsList className="h-auto flex-wrap gap-1">
          <TabsTrigger value="sager">Vad hyresgästerna säger</TabsTrigger>
          <TabsTrigger value="fraga"><Sparkles className="mr-1.5 h-4 w-4" />Fråga enkäten</TabsTrigger>
        </TabsList>
      {analys?.ok && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-sans text-sm text-muted-foreground">
              Följer med till målregistreringen:{" "}
              <span className="font-semibold text-foreground">
                {valda.length} fokuspunkter
              </span>
            </div>
          </div>

          <TabsContent value="sager" className="space-y-5">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setFlik("fraga")}
                className="flex h-auto w-full items-center gap-3 whitespace-normal rounded-xl border border-brand-red/40 bg-brand-red/5 p-4 text-left transition-colors hover:bg-brand-red/10"
              >
                <Sparkles className="h-5 w-5 shrink-0 text-brand-red" />
                <span className="flex-1">
                  <span className="block font-sans text-sm font-bold">Undrar ni något särskilt? Fråga enkäten</span>
                  <span className="block font-serif text-sm text-muted-foreground">
                    Till exempel "Vad tycker hyresgästerna om tryggheten?". Viktiga svar kan ni bocka i och ta med till målen.
                  </span>
                </span>
                <span className="font-sans text-sm font-semibold text-brand-red">Fråga →</span>
              </Button>
            <section className="rounded-xl border border-border bg-muted/25 p-5">
              {analys.period && <div className="font-hand text-xs text-muted-foreground">Mätperiod: {analys.period}</div>}
              <p className="max-w-3xl font-serif text-base leading-relaxed">{analys.sammanfattning}</p>
            </section>
            {analys.enhetsKopplingar.length > 0 && (
              <section className="space-y-2 rounded-xl border-l-4 border-brand-teal bg-brand-teal/[0.05] p-5">
                <h3 className="font-sans text-base font-bold">Detta kan vara relevant för {session.hyresgast_analys?.enhetNamn ?? enhetNamn}</h3>
                <p className="font-serif text-sm text-muted-foreground">
                  AI:s förslag på kopplingar till er enhet. Ta ställning tillsammans, det är inte enhetens egna enkätresultat.
                </p>
                <ul className="grid gap-2 md:grid-cols-2">
                  {analys.enhetsKopplingar.map((k) => (
                    <li key={k.titel} className="rounded-lg border border-border bg-card p-4">
                      <div className="font-sans font-semibold">{k.titel}</div>
                      <div className="mt-0.5 font-serif text-sm leading-relaxed">{k.koppling}</div>
                      <div className="mt-1 font-sans text-xs text-muted-foreground">Belägg i enkäten: {k.belagg}</div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {visade.length > 0 && (
              <section className="space-y-2">
          <h3 className="font-sans text-base font-bold">
            Vad hyresgästerna säger – teman att ta ställning till <span className="font-sans text-sm font-normal text-muted-foreground">({valda.length} valda)</span>
          </h3>
          <p className="font-serif text-sm text-muted-foreground">Vad kan vår enhet bidra med? Välj utifrån ert uppdrag, inte enbart utifrån lägst betyg.</p>
          <details className="group max-w-3xl rounded-lg border-l-2 border-brand-red bg-brand-red/5 font-sans text-sm leading-relaxed">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
              Bocka i de 2-3 punkter som teamet tycker är viktigast
              <span className="text-xs font-normal text-muted-foreground group-open:hidden">Vad händer sen?</span>
              <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">Dölj</span>
            </summary>
            <p className="px-4 pb-3 text-muted-foreground">
              Det ni bockar i följer med till sista steget, <span className="font-semibold text-foreground">Registrera verksamhetsmål</span>.
              Där vägs det ihop med ert nuläge, önskade läge och affärsmålen till fokusområden bredvid formuläret.
              Ni skriver sedan målen själva, och enkätens siffror kan bli utgångsvärden för nyckeltalen.
            </p>
          </details>
          <div className="grid gap-2 md:grid-cols-2">
            {visade.map((f) => {
              const vald = arVald(f);
              return (
                <label
                  key={f.titel}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border bg-card p-4 transition-colors",
                    vald ? "border-brand-red bg-brand-red/5" : "border-border",
                  )}
                >
                  <Checkbox checked={vald} disabled={!kanRedigera} onCheckedChange={() => vaxla(f)} className="mt-0.5" />
                  <span>
                    <span className="block font-sans font-semibold">{f.titel}</span>
                    {f.paverkan && (
                      <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 font-sans text-xs font-semibold", f.paverkan === "direkt" ? "bg-brand-teal/15 text-brand-teal" : "bg-muted text-muted-foreground")}>
                        {f.paverkan === "direkt" ? "Ni påverkar direkt" : "Ni påverkar tillsammans med andra"}
                      </span>
                    )}
                    <span className="mt-0.5 block font-serif text-sm leading-relaxed text-muted-foreground">{f.varfor}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {kanRedigera && <Button variant="outline" onClick={hamtaFler} disabled={busy || flerBusy}>
              <Plus className="mr-1.5 h-4 w-4" />{flerBusy ? "Läser fler teman…" : "Visa fler teman"}
            </Button>}
            {flerMeddelande && <p role="status" className="font-serif text-sm text-muted-foreground">{flerMeddelande}</p>}
          </div>
        </section>
            )}
          </TabsContent>

        </>
      )}
      {!analys?.ok && <TabsContent value="sager"><p className="font-serif text-sm text-muted-foreground">Hämta enkäten för att se sammanfattningen och valbara teman.</p></TabsContent>}
      <TabsContent value="fraga">
        <FragaEnkaten key={session.hyresgast_omrade ?? omrade} omrade={session.hyresgast_omrade ?? omrade} valda={valda} onVaxla={vaxla} kanRedigera={kanRedigera} />
      </TabsContent>
      </Tabs>
    </div>
  );
}
