import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { usePermissions } from "@/hooks/use-permissions";
import { UppfoljningAdmin } from "@/components/administration/hallbarhet/uppfoljning-admin";
import { UppfoljningUnderlag } from "@/components/hallbarhet/uppfoljning/uppfoljning-underlag";

export const Route = createFileRoute("/_authenticated/hallbarhet/uppfoljning")({
  head: () => ({
    meta: [
      { title: "Hållbarhetsuppföljning (test) · Rodret" },
      { name: "description", content: "Testsida för ny uppföljning av Organisationen:s hållbarhetsarbete per område och mått." },
      { property: "og:title", content: "Hållbarhetsuppföljning (test) · Rodret" },
      { property: "og:description", content: "Testsida för ny uppföljning av Organisationen:s hållbarhetsarbete per område och mått." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Uppfoljning,
});

function Uppfoljning() {
  const perm = usePermissions();
  return (
    <>
      <PageHeader title="Hållbarhetsuppföljning (test)" description="Social hållbarhet — indikatorer, källmatchningar och insamlingsbehov." />
      <PageContent>
        <UppfoljningUnderlag />
        {perm.arHallbarhetsansvarig && (
          <details className="mt-8 rounded-xl border border-border bg-card p-4 shadow-sm">
            <summary className="cursor-pointer font-sans text-sm font-semibold">Inställningar: målmått, delmål och datakällor</summary>
            <p className="mt-3 text-sm text-muted-foreground">Befintliga KPI-inställningar. Excelunderlagets indikatorer har ännu inte kopplats till dessa mått.</p>
            <div className="mt-4"><UppfoljningAdmin /></div>
          </details>
        )}
      </PageContent>
    </>
  );
}
