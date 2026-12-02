import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Info } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { DeadlinesSection } from "@/components/deadlines-section";
import { PerioderSection } from "@/components/perioder-section";

export const Route = createFileRoute("/_authenticated/administration/deadlines")({
  component: DeadlinesPage,
});

function DeadlinesPage() {
  const perm = usePermissions();
  if (perm.loading) {
    return <PageContent><p className="text-muted-foreground">Läser in…</p></PageContent>;
  }
  if (!perm.isAdmin && !perm.isGranskare) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Endast för admin och målgranskarna" />
        <PageContent>
          <Card className="max-w-xl border-border/70">
            <CardContent className="flex items-start gap-3 p-6">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <p className="font-serif text-sm text-muted-foreground">
                Bara administratörer och målgranskarna kan hantera deadlines.
              </p>
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Deadlines"
        description="Sätt sista datum för att registrera mål, prognoser, bokslut och internkontroll."
      />
      <PageContent>
        <PerioderSection />
        <DeadlinesSection />
      </PageContent>
    </>
  );
}
