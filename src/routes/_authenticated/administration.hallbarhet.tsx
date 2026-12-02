import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { usePermissions } from "@/hooks/use-permissions";
import { KpiAdmin } from "@/components/administration/hallbarhet/kpi-admin";
import { HamtaKundenkat } from "@/components/administration/hallbarhet/hamta-kundenkat";
import { OmradeAdmin } from "@/components/administration/hallbarhet/omrade-admin";

export const Route = createFileRoute("/_authenticated/administration/hallbarhet")({
  head: () => ({
    meta: [
      { title: "Hållbarhet och KPI:er · Rodret" },
      { name: "description", content: "Redigera Organisationen:s hållbarhetsområden och KPI:er med datakälla och mognad." },
      { property: "og:title", content: "Hållbarhet och KPI:er · Rodret" },
      { property: "og:description", content: "Redigera Organisationen:s hållbarhetsområden och KPI:er med datakälla och mognad." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HallbarhetAdmin,
});

function HallbarhetAdmin() {
  const perm = usePermissions();
  if (!perm.arHallbarhetsansvarig) {
    return <PageContent><p className="text-sm text-muted-foreground">Den här sidan är bara för administratörer och hållbarhetsansvariga.</p></PageContent>;
  }
  return (
    <>
      <PageHeader title="Hållbarhet och KPI:er" description="Se direkt vilka områden som är tunna. Klicka på ett område för att se och ändra dess mått." actions={<HamtaKundenkat />} />
      <PageContent>
        <div className="space-y-8">
          <KpiAdmin />
          <details className="rounded-lg border border-border bg-card p-4">
            <summary className="cursor-pointer font-sans text-sm font-semibold text-muted-foreground">Ändra själva hållbarhetsområdena</summary>
            <div className="mt-4"><OmradeAdmin /></div>
          </details>
        </div>
      </PageContent>
    </>
  );
}
