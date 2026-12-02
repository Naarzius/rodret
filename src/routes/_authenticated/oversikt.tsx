import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, PageContent } from "@/components/page-header";
import { PeriodProvider, PeriodSelector, usePeriod } from "@/components/period-selector";
import { ScopePicker } from "@/components/scope-picker";
import { useScope } from "@/lib/scope-context";
import { TrafikljusDot } from "@/components/trafikljus";
import { Card, CardContent } from "@/components/ui/card";
import {
  fetchAffarsplansmal,
  fetchMalomraden,
  fetchUppfoljningarForPeriod,
  fetchVerksamhetsmal,
} from "@/lib/data";
import type { Trafikljus } from "@/lib/types";
import { OversiktPerOmrade } from "@/components/oversikt-per-omrade";
import { useState } from "react";
import { KlarFilter, matcharKlarFilter, raknaKlar, type KlarFilterVal } from "@/components/klar-filter";

export const Route = createFileRoute("/_authenticated/oversikt")({
  head: () => ({
    meta: [
      { title: "Översikt – så går det för din verksamhet | Rodret" },
      {
        name: "description",
        content:
          "Trafikljusöversikt över verksamhetsmål per period för din enhet och underliggande enheter.",
      },
      { property: "og:title", content: "Översikt – så går det för din verksamhet" },
      {
        property: "og:description",
        content: "Trafikljusöversikt över verksamhetsmål per period i Rodret.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <PeriodProvider>
      <Oversikt />
    </PeriodProvider>
  ),
});

function Oversikt() {
  const { period, ar } = usePeriod();
  const { scope, scopedEnhetIds, scopeLabel, orgs } = useScope();

  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const omraden = useQuery({ queryKey: ["malomraden", ar], queryFn: () => fetchMalomraden(ar) });
  const mal = useQuery({ queryKey: ["mal", ar], queryFn: () => fetchVerksamhetsmal(ar) });
  const uppf = useQuery({
    queryKey: ["uppf", ar, period],
    queryFn: () => fetchUppfoljningarForPeriod(ar, period),
  });

  const uppfMap = new Map((uppf.data ?? []).map((u) => [u.mal_id, u]));

  // Endast mål inom vald scope (enheten + alla underliggande enheter).
  const scopadeMal = (mal.data ?? []).filter((m) => scopedEnhetIds.has(m.enhet_id));

  const stats: Record<Trafikljus, number> = { gron: 0, gul: 0, rod: 0, ingen: 0 };
  for (const m of scopadeMal) {
    const status = uppfMap.get(m.id)?.status ?? "ingen";
    stats[status]++;
  }
  const total = scopadeMal.length;
  const [klarFilter, setKlarFilter] = useState<KlarFilterVal>("alla");
  const klarAntal = raknaKlar(scopadeMal, uppfMap);
  const filtreradeMal = scopadeMal.filter((m) => matcharKlarFilter(klarFilter, m, uppfMap.get(m.id)));


  const rubrik = scope.mode === "org" ? "Läget just nu – hela Organisationen" : `Läget just nu – ${scopeLabel}`;

  return (
    <>
      <PageHeader
        eyebrow="Följ upp verksamheten"
        title={rubrik}
        description={
          scope.mode === "org"
            ? `Trafikljusrapport per period för hela Organisationen. Just nu visas ${period} ${ar}.`
            : `Trafikljusrapport per period för ${scopeLabel} och underliggande enheter. Just nu visas ${period} ${ar}.`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ScopePicker />
            <PeriodSelector />
          </div>
        }
      />
      <PageContent>
        {/* KPI-kort */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <KpiCard label="Verksamhetsmål totalt" value={total} />
          <KpiCard
            label="På väg mot mål"
            value={stats.gron}
            accent="text-status-green"
            dot="gron"
          />
          <KpiCard
            label="Osäkert läge"
            value={stats.gul}
            accent="text-[color:oklch(0.5_0.15_85)]"
            dot="gul"
          />
          <KpiCard label="Riskerar" value={stats.rod} accent="text-brand-red" dot="rod" />
          <KpiCard label={`Klarmarkerade ${period}`} value={klarAntal.klara + klarAntal.avslutade} suffix={`av ${total}`} accent="text-brand-green" />
        </div>

        <h2 className="mt-10 mb-1 font-sans text-xl font-bold">Mål per målområde {ar}</h2>
        <p className="mb-4 font-serif text-sm text-muted-foreground">
          Klicka på ett målområde för att se dess affärsmål. Klicka på ett affärsmål för att se enheterna och deras mål.
        </p>
        {total > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">Visa</span>
            <KlarFilter value={klarFilter} onChange={setKlarFilter} antal={klarAntal} />
          </div>
        )}
        {total > 0 && filtreradeMal.length === 0 && (
          <p className="mb-4 font-serif text-sm text-muted-foreground">Inga mål matchar valet.</p>
        )}
        <OversiktPerOmrade period={period} mal={filtreradeMal} omraden={omraden.data ?? []} affars={affars.data ?? []} orgs={orgs} uppf={uppfMap} />
        {!mal.isLoading && scopadeMal.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Inga verksamhetsmål registrerade för {scopeLabel} {ar}.
          </p>
        )}
      </PageContent>
    </>
  );
}

function KpiCard({
  label,
  value,
  accent,
  dot,
  suffix,
}: {
  suffix?: string;
  label: string;
  value: number;
  accent?: string;
  dot?: Trafikljus;
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
          {dot && <TrafikljusDot status={dot} />}
          {label}
        </div>
        <div className={"mt-2 font-sans text-4xl font-extrabold " + (accent ?? "text-foreground")}>
          {value}
          {suffix && <span className="ml-1.5 text-base font-semibold text-muted-foreground">{suffix}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
