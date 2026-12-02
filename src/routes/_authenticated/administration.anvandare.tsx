import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Info } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { AnvandareSection } from "@/components/administration/anvandare-section";
import { EnheterUtanChef } from "@/components/administration/enheter-utan-chef";
import { EnheterAdmin } from "@/components/administration/enheter-admin";
import { AllaPersoner } from "@/components/administration/alla-personer";
import { EntraOrganisation } from "@/components/administration/entra-organisation";
import { NotisMejlAdministration } from "@/components/administration/notis-mejl";

export const Route = createFileRoute("/_authenticated/administration/anvandare")({
  head: () => ({ meta: [
    { title: "Användare och behörigheter | Rodret Organisationen" },
    { name: "description", content: "Hantera användarnas namn och behörigheter i Rodret för Organisationen." },
    { property: "og:title", content: "Användare och behörigheter | Rodret Organisationen" },
    { property: "og:description", content: "Administration av användare och behörigheter i Rodret för Organisationen." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AnvandarePage,
});

function AnvandarePage() {
  const perm = usePermissions();
  if (perm.loading) {
    return <PageContent><p className="text-muted-foreground">Läser in…</p></PageContent>;
  }
  if (!perm.isAdmin && perm.isGranskare) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Enhetsbeskrivningar" description="Beskriv vad varje enhet i organisationen gör." />
        <PageContent><EnheterAdmin baraBeskrivning /></PageContent>
      </>
    );
  }
  if (!perm.isAdmin) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Endast för admin" />
        <PageContent>
          <Card className="max-w-xl border-border/70">
            <CardContent className="flex items-start gap-3 p-6">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <p className="font-serif text-sm text-muted-foreground">
                Bara administratörer kan hantera användare och behörigheter.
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
        title="Användare och behörigheter"
        description="Se alla som har konto i Rodret, bjud in nya och ändra behörigheter."
      />
      <PageContent>
        <NotisMejlAdministration />
        <EntraOrganisation />
        <AllaPersoner />
        <div className="mb-6">
          <EnheterUtanChef />
        </div>
        <EnheterAdmin />
        <AnvandareSection />
      </PageContent>
    </>
  );
}
