import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useScope } from "@/lib/scope-context";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArSelectItems } from "@/components/ar-select-items";
import { useAktivtAr } from "@/lib/verksamhetsar";
import { hallbarhetQuery, type HallbarhetsOmrade } from "@/lib/hallbarhet";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Utveckling } from "@/components/hallbarhet/utveckling/utveckling";
import { VyRad } from "@/components/vy-rad";
import { HamtaKundenkat } from "@/components/administration/hallbarhet/hamta-kundenkat";
import { usePermissions } from "@/hooks/use-permissions";
import { KpiUppfoljning } from "@/components/hallbarhet/kpi-uppfoljning";
import { StyrandeDokumentVy } from "@/components/hallbarhet/styrande/styrande-dokument";
import { AnsvarVy } from "@/components/hallbarhet/ansvar-vy";

export const Route = createFileRoute("/_authenticated/hallbarhet/")({
  head: () => ({
    meta: [
      { title: "Hållbarhetsöversikt · Rodret" },
      { name: "description", content: "Vilka av Organisationen:s hållbarhetsområden verksamhetsmålen bidrar till." },
      { property: "og:title", content: "Hållbarhetsöversikt · Rodret" },
      { property: "og:description", content: "Vilka av Organisationen:s hållbarhetsområden verksamhetsmålen bidrar till." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Hallbarhetsoversikt,
});

type MalRad = { id: string; titel: string; enhet_id: string; hallbarhetsomrade_id: string | null; hallbarhetsomrade2_id: string | null; organisationsenhet: { namn: string } | null };

function Hallbarhetsoversikt() {
  const aktivtAr = useAktivtAr();
  const [valtAr, setValtAr] = useState<number | null>(null);
  const ar = valtAr ?? aktivtAr;
  const omr = useQuery(hallbarhetQuery);
  const perm = usePermissions();
  const mal = useQuery({
    queryKey: ["hallbarhet-mal", ar],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("verksamhetsmal")
        .select("id, titel, enhet_id, hallbarhetsomrade_id, hallbarhetsomrade2_id, organisationsenhet(namn)")
        .eq("ar", ar)
        .order("titel");
      if (error) throw error;
      return (data ?? []) as unknown as MalRad[];
    },
  });

  const { scope, scopedEnhetIds, setScope } = useScope();
  // Modulen öppnar alltid på koncernnivå; därefter kan man bryta ner via "Vy för".
  const [startat, setStartat] = useState(false);
  useEffect(() => { if (!startat) { setStartat(true); if (perm.serHallbarhet && scope.mode !== "org") setScope({ mode: "org" }); } }, [startat, perm.serHallbarhet, scope.mode, setScope]);
  const alla = (mal.data ?? []).filter((m) => scope.mode === "org" || scopedEnhetIds.has(m.enhet_id));
  const med = alla.filter((m) => m.hallbarhetsomrade_id || m.hallbarhetsomrade2_id);
  const andel = alla.length ? Math.round((med.length / alla.length) * 100) : 0;
  const omraden = omr.data ?? [];
  const perOmrade = (id: string) => med.filter((m) => m.hallbarhetsomrade_id === id || m.hallbarhetsomrade2_id === id);

  if (perm.loading || perm.hallbarhetLaddar) {
    return <PageContent><p className="text-muted-foreground">Läser in…</p></PageContent>;
  }
  if (!perm.serHallbarhet) {
    return (
      <>
        <PageHeader title="Hållbarhetsöversikt" />
        <PageContent>
          <Card className="max-w-xl border-border/70">
            <CardContent className="p-6 font-serif text-sm text-muted-foreground">
              Den här sidan är till för administratörer, hållbarhetsansvariga och ledningen. Du ser fortfarande hållbarhetsstödet när du skriver dina mål.
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Hållbarhetsöversikt"
        description="Hur verksamhetsmålen bidrar till Organisationen:s klimatomställning och sociala hållbarhet."
        actions={
          <div className="flex h-11 items-stretch divide-x divide-border overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            {perm.arHallbarhetsansvarig && <HamtaKundenkat variant="ghost" className="h-full rounded-none px-4 font-sans text-sm" />}
            <VyRad className="!rounded-none !border-0 !shadow-none !px-4" />
            <Select value={String(ar)} onValueChange={(v) => setValtAr(Number(v))}>
              <SelectTrigger className="h-full w-28 rounded-none border-0 shadow-none focus:ring-0"><SelectValue /></SelectTrigger>
              <SelectContent><ArSelectItems /></SelectContent>
            </Select>
          </div>
        }
      />
      <PageContent>
        <Tabs defaultValue="utveckling">
          <TabsList className="mb-5">
            <TabsTrigger value="utveckling">Utveckling</TabsTrigger>
            <TabsTrigger value="mal">Mål och koppling</TabsTrigger>
            <TabsTrigger value="kpi">KPI och uppföljning</TabsTrigger>
            <TabsTrigger value="styrande">Styrande dokument</TabsTrigger>
            <TabsTrigger value="ansvar">Vem ansvarar</TabsTrigger>
          </TabsList>
          <TabsContent value="utveckling"><Utveckling omraden={omraden} mal={alla} ar={ar} /></TabsContent>
          <TabsContent value="kpi"><KpiUppfoljning ar={ar} /></TabsContent>
          <TabsContent value="styrande"><StyrandeDokumentVy omraden={omraden} mal={alla} ar={ar} /></TabsContent>
          <TabsContent value="ansvar"><AnsvarVy /></TabsContent>
          <TabsContent value="mal">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <Siffra etikett="Mål med hållbarhetskoppling" varde={med.length} />
            <Siffra etikett="Mål utan koppling" varde={alla.length - med.length} />
            <Siffra etikett="Andel med koppling" varde={`${andel} %`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {(["klimat", "social"] as const).map((spar) => (
              <SparRader key={spar} spar={spar} omraden={omraden.filter((o) => o.spar === spar)} perOmrade={perOmrade} />
            ))}
          </div>
          <p className="font-serif text-sm text-muted-foreground">
            Områden utan mål är inte nödvändigtvis ett problem, men det är värt att veta om det är ett val eller en blind fläck.
          </p>

          {med.length === 0 && <p className="text-sm text-muted-foreground">Inga mål är kopplade ännu för {ar}.</p>}
        </div>
          </TabsContent>
        </Tabs>
      </PageContent>
    </>
  );
}

function Siffra({ etikett, varde }: { etikett: string; varde: number | string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="font-sans text-3xl font-extrabold">{varde}</div>
        <div className="text-xs text-muted-foreground">{etikett}</div>
      </CardContent>
    </Card>
  );
}

function SparRam({ spar, children, hoger }: { spar: "klimat" | "social"; children: React.ReactNode; hoger?: React.ReactNode }) {
  const k = spar === "klimat";
  return (
    <div className={cn("overflow-hidden rounded-2xl border-2", k ? "border-status-green/40 bg-status-green/[0.04]" : "border-brand-teal/40 bg-brand-teal/[0.04]")}>
      <div className={cn("flex items-center justify-between gap-3 px-5 py-3", k ? "bg-status-green/10" : "bg-brand-teal/10")}>
        <h3 className={cn("font-sans text-xl font-bold", k ? "text-status-green" : "text-brand-teal")}>{k ? "Klimat" : "Social hållbarhet"}</h3>
        {hoger}
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </div>
  );
}

function SparRader({ spar, omraden, perOmrade }: { spar: "klimat" | "social"; omraden: HallbarhetsOmrade[]; perOmrade: (id: string) => MalRad[] }) {
  const totalt = omraden.reduce((s, o) => s + perOmrade(o.id).length, 0);
  const [oppna, setOppna] = useState<Set<string>>(new Set());
  const vaxla = (id: string) => setOppna((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <SparRam spar={spar} hoger={<span className="text-sm font-medium text-foreground/70">{totalt} mål</span>}>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[1fr_4rem_4.5rem] border-b border-border px-4 py-2 text-xs font-semibold text-muted-foreground">
          <span>Område</span><span className="text-right">Mål</span><span className="text-right">Enheter</span>
        </div>
        {omraden.map((o) => {
          const m = perOmrade(o.id);
          const enheter = new Set(m.map((x) => x.enhet_id)).size;
          const noll = m.length === 0;
          const oppen = oppna.has(o.id);
          const rad = (
            <>
              <span className="flex flex-wrap items-center gap-2">
                {!noll && <ChevronDown className={cn("h-4 w-4 shrink-0 text-primary transition-transform", oppen ? "" : "-rotate-90")} />}
                {o.namn}
                {noll && <span className="rounded-full bg-status-yellow-bg px-2 py-0.5 text-[11px] font-semibold text-foreground/80">Inga mål</span>}
              </span>
              <span className={cn("text-right text-base font-bold", noll && "text-muted-foreground")}>{m.length}</span>
              <span className="text-right text-muted-foreground">{enheter}</span>
            </>
          );
          const kl = "grid w-full grid-cols-[1fr_4rem_4.5rem] items-center px-4 py-3 text-left text-sm";
          return (
            <div key={o.id} className="border-b border-border/60 last:border-b-0">
              {noll ? <div className={kl}>{rad}</div> : (
                <button type="button" aria-expanded={oppen} onClick={() => vaxla(o.id)}
                  className={cn(kl, "cursor-pointer transition-colors hover:bg-muted/60", oppen && "bg-muted/40 font-semibold")}>{rad}</button>
              )}
              {oppen && (
                <ul className="divide-y divide-border/60 bg-muted/20 px-4 pb-2 pl-10">
                  {m.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                      <Link to="/mal/$malId" params={{ malId: x.id }} className="text-sm hover:text-primary hover:underline">{x.titel}</Link>
                      <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs text-foreground/70 ring-1 ring-border">{x.organisationsenhet?.namn}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </SparRam>
  );
}
