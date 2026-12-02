import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck, ListChecks, Clock, Search, AlertCircle, X, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useScope } from "@/lib/scope-context";
import { useValtAr } from "@/lib/verksamhetsar";
import { fetchPlaner, fetchRisker, fetchKontrollmomentForPlan } from "@/lib/internkontroll";
import { fetchOrganisationsenheter, fetchProfiler } from "@/lib/data";
import { planriskLuckor, riskensHanteringsniva } from "@/lib/riskhantering";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent } from "@/components/ui/select";
import { ArSelectItems } from "@/components/ar-select-items";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/intern-kontroll/foljupp")({
  head: () => ({ meta: [
    { title: "Följ upp risker | Rodret Organisationen" },
    { name: "description", content: "Följ upp planrisker, enhetens egna risker och risker som väntar på beslut i Rodret." },
    { property: "og:title", content: "Följ upp risker | Rodret Organisationen" },
    { property: "og:description", content: "Samlad riskuppföljning med kontrollansvar och nästa kontrolldatum." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { vy: "plan" | "enhet" | "vantar" } => ({
    vy: search["vy"] === "enhet" || search["vy"] === "vantar" ? search["vy"] : "plan",
  }),
  component: FoljUppRiskerHub,
});

function FoljUppRiskerHub() {
  const { scopedEnhetIds, scopeLabel } = useScope();
  const [ar, setAr] = useValtAr();
  const { vy } = Route.useSearch();
  const navigate = useNavigate();
  const [sok, setSok] = useState("");
  const [sokOppet, setSokOppet] = useState(false);
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });
  const synliga = (planer.data ?? []).filter((p) => scopedEnhetIds.has(p.enhet_id));
  const planIds = synliga.map((p) => p.id).sort().join(",");
  const underlag = useQuery({
    queryKey: ["ik-riskuppfoljning", ar, planIds],
    enabled: planer.isSuccess,
    queryFn: async () => {
      const rader = await Promise.all(synliga.map(async (p) => {
        const [risker, kontroller] = await Promise.all([fetchRisker(p.id), fetchKontrollmomentForPlan(p.id)]);
        return risker.map((risk) => ({ risk, enhetId: p.enhet_id, kontroller: kontroller.filter((k) => k.risk_id === risk.id) }));
      }));
      return rader.flat();
    },
  });
  const grupper = [
    { key: "plan", titel: "I internkontrollplanen", ikon: ShieldCheck },
    { key: "enhet", titel: "Enhetens egna risker", ikon: ListChecks },
    { key: "vantar", titel: "Väntar på beslut", ikon: Clock },
  ] as const;
  const rader = underlag.data ?? [];
  const enhetsnamn = (id: string) => orgs.data?.find((o) => o.id === id)?.namn ?? "";
  const antalLuckor = rader.filter((r) => planriskLuckor(r.risk.ikp_status, r.kontroller).length > 0).length;
  const laddar = planer.isPending || underlag.isPending;
  const fel = planer.isError || underlag.isError;
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
      <Link
        to="/intern-kontroll/kontrollmoment"
        className="group relative block h-full overflow-hidden rounded-2xl border border-brand-burgundy/20 bg-card p-8 text-left shadow-sm transition-all hover:border-brand-burgundy/45"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-burgundy/12 text-brand-burgundy">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <div><h2 className="mt-1 font-sans text-2xl font-bold">Genomför kontroll</h2>
        <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
          Utför de planerade kontrollmomenten för dina risker och dokumentera
          resultatet.
        </p>
        <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-burgundy">
          Öppna kontrollmoment
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div></div>
      </Link>

      <Link
        to="/intern-kontroll/atgarder"
        className="group relative block h-full overflow-hidden rounded-2xl border border-brand-teal/20 bg-gradient-to-br from-card via-card to-brand-teal/8 p-8 text-left shadow-sm transition-all hover:border-brand-teal/45"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/12 text-brand-teal">
          <ListChecks className="h-7 w-7" />
        </div>
        <div><h2 className="mt-1 font-sans text-2xl font-bold">Vidta åtgärd</h2>
        <p className="mt-3 font-serif text-base leading-relaxed text-muted-foreground">
          Registrera och följ upp åtgärder som ska minska sannolikhet eller
          konsekvens för identifierade risker.
        </p>
        <div className="mt-6 inline-flex items-center gap-1 font-sans text-sm font-bold text-brand-teal">
          Öppna åtgärder
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div></div>
      </Link>
      </div>
      <section className="space-y-4 border-t border-border pt-6" aria-label="Registrerade risker">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:flex sm:justify-between">
        <h2 className="min-w-0 font-sans text-lg font-bold">Registrerade risker</h2>
        <div className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 sm:flex">
          <Button variant="ghost" className="min-h-11 min-w-0 justify-start px-2 text-muted-foreground sm:max-w-72" title={`Byt enhet: ${scopeLabel}`} aria-label={`Byt enhet: ${scopeLabel}`} onClick={() => document.getElementById("scope-picker-knapp")?.click()}>
            <span className="min-w-0 truncate">{scopeLabel}</span><ChevronDown className="shrink-0" />
          </Button>
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="min-h-11 w-20 shrink-0 border-0 bg-transparent px-2 shadow-none" aria-label="År"><SelectValue /></SelectTrigger>
            <SelectContent><ArSelectItems /></SelectContent>
          </Select>
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" title={sokOppet ? "Stäng sökning" : "Sök risker"} aria-label={sokOppet ? "Stäng sökning" : "Sök risker"} aria-expanded={sokOppet} aria-controls="risksokning" onClick={() => { setSokOppet(!sokOppet); if (sokOppet) setSok(""); }}>
            {sokOppet ? <X /> : <Search />}
          </Button>
        </div>
      </div>
      {sokOppet && <div id="risksokning" className="relative max-w-md">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input autoFocus value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Sök risk eller enhet…" aria-label="Sök risk eller enhet" className="pl-9" />
      </div>}
      <Tabs value={vy} onValueChange={(v) => {
        if (v === "plan" || v === "enhet" || v === "vantar") void navigate({ to: "/intern-kontroll/foljupp", search: { vy: v } });
      }}>
        <TabsList className="grid h-auto w-full grid-cols-1 gap-1 rounded-lg border border-border bg-card p-1.5 sm:grid-cols-3">
          {grupper.map((g) => <TabsTrigger key={g.key} value={g.key} className="min-h-12 gap-2 whitespace-normal px-3 py-3 text-left hover:bg-muted/60 data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-none motion-reduce:transition-none">
            <g.ikon className="h-4 w-4 shrink-0" />{g.titel}
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-bold tabular-nums">{laddar || fel ? "–" : rader.filter((r) => riskensHanteringsniva(r.risk.ikp_status) === g.key).length}</span>
          </TabsTrigger>)}
        </TabsList>
        {grupper.map((g) => <TabsContent key={g.key} value={g.key} className="mt-4 space-y-4">
          {g.key === "plan" && antalLuckor > 0 && <div className="flex items-start gap-2 rounded-md border border-org-yellow/50 bg-org-yellow/10 p-3 text-sm"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{antalLuckor} planrisker behöver kompletteras med kontroll, ansvarig eller nästa kontrolldatum.</span></div>}
          {laddar ? <p className="py-6 text-muted-foreground">Hämtar risker…</p> : fel ? <p role="alert" className="py-6 text-destructive">Riskerna kunde inte hämtas. Ladda om sidan och försök igen.</p> : (() => {
            const lista = rader.filter((r) => riskensHanteringsniva(r.risk.ikp_status) === g.key)
              .filter((r) => `${r.risk.titel} ${enhetsnamn(r.enhetId)}`.toLocaleLowerCase("sv").includes(sok.trim().toLocaleLowerCase("sv")));
            return lista.length === 0 ? <p className="rounded-lg border border-dashed border-border bg-card p-6 text-muted-foreground">{sok ? "Inga risker matchar sökningen." : "Inga risker i den här gruppen för vald enhet och år."}</p> : <div className="space-y-3">{lista.map(({ risk, kontroller, enhetId }) => {
              const luckor = planriskLuckor(risk.ikp_status, kontroller);
              return <article key={risk.id} className="overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-5 sm:px-6">
                  <div className="min-w-0">
                    <Link to="/intern-kontroll/risk/$riskId" params={{ riskId: risk.id }} className="font-sans text-lg font-bold text-foreground hover:text-primary hover:underline break-words">{risk.titel}</Link>
                    <p className="mt-1 text-sm text-muted-foreground">{enhetsnamn(enhetId)} · {risk.riskomrade ?? "Riskområde saknas"}</p>
                  </div>
                  <Link to="/intern-kontroll/risk/$riskId" params={{ riskId: risk.id }} className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold text-primary hover:underline">Öppna risk<ArrowRight className="h-4 w-4" /></Link>
                </div>
                {luckor.length > 0 && <div className="flex flex-wrap gap-2 px-5 pb-4 sm:px-6">{luckor.map((l) => <span key={l} className="rounded border border-org-yellow/50 bg-org-yellow/10 px-2 py-1 text-xs font-semibold">{l}</span>)}</div>}
                <div className="border-t border-border bg-muted/25 px-5 py-4 sm:px-6">
                {kontroller.length === 0 ? <p className="text-sm text-muted-foreground">{g.key === "plan" ? "Ingen kontroll registrerad ännu." : "Inga kontrollmoment registrerade."}</p> : <ul className="space-y-3">{kontroller.map((k) => <li key={k.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                  <Link to="/intern-kontroll/kontroll/$kmId" params={{ kmId: k.id }} className="font-semibold hover:underline">{k.namn}</Link>
                  <span className="text-muted-foreground">{profiler.data?.find((p) => p.id === k.ansvarig)?.namn ?? (k.ansvarig ? "Ansvarig vald" : "Ansvarig saknas")} · {k.status === "avslutad" ? "Avslutad" : k.status === "pausad" ? "Pausad" : k.nasta_deadline ? `Nästa kontroll: ${k.nasta_deadline}` : "Nästa datum saknas"}</span>
                </li>)}</ul>}
                </div>
              </article>;
            })}</div>;
          })()}
        </TabsContent>)}
      </Tabs>
      </section>

    </div>
  );
}
