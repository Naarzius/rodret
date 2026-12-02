import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { usePermissions } from "@/hooks/use-permissions";
import { CalendarClock, UserPlus, FileText, Info, ArrowRight, Rocket, Leaf } from "lucide-react";

export const Route = createFileRoute("/_authenticated/installningar")({
  component: InstallningarPage,
});

type Kort = {
  to:
    | "/administration/deadlines"
    | "/administration/anvandare"
    | "/administration/dokument"
    | "/administration/hallbarhet"
    | "/lanseringsstatus";
  titel: string;
  beskrivning: string;
  icon: typeof CalendarClock;
  visa: (p: { isAdmin: boolean; isGranskare: boolean }) => boolean;
};

const KORT: Kort[] = [
  {
    to: "/administration/deadlines",
    titel: "Deadlines",
    beskrivning: "Sätt sista datum för budget, prognoser, bokslut och internkontroll.",
    icon: CalendarClock,
    visa: (p) => p.isAdmin || p.isGranskare,
  },
  {
    to: "/administration/anvandare",
    titel: "Användare och behörigheter",
    beskrivning: "Bjud in medarbetare, tilldela admin­roll och koppla enhetsbehörigheter.",
    icon: UserPlus,
    visa: (p) => p.isAdmin,
  },
  {
    to: "/administration/dokument",
    titel: "Dokument",
    beskrivning: "Ladda upp och versionshantera affärsplan, ägardirektiv och andra system­dokument.",
    icon: FileText,
    visa: (p) => p.isAdmin,
  },
  {
    to: "/administration/hallbarhet",
    titel: "Hållbarhet och KPI:er",
    beskrivning: "Redigera hållbarhetsområden och KPI:er med datakälla, mognad och utgångsvärde.",
    icon: Leaf,
    visa: (p) => p.isAdmin,
  },
  {
    to: "/lanseringsstatus",
    titel: "Lanseringsstatus",
    beskrivning: "Checklista över vad som återstår innan Rodret publiceras – inklusive IT-beroenden.",
    icon: Rocket,
    visa: (p) => p.isAdmin || p.isGranskare,
  },
];


function InstallningarPage() {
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
              <div>
                <p className="font-sans font-semibold">Behörighet saknas</p>
                <p className="font-serif text-sm text-muted-foreground">
                  Bara administratörer och målgranskarna kan öppna administrationen.
                </p>
              </div>
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }

  const synliga = KORT.filter((k) => k.visa({ isAdmin: perm.isAdmin, isGranskare: perm.isGranskare }));

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Administration"
        description="Välj vad du vill hantera nedan."
      />
      <PageContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {synliga.map((k) => {
            const Icon = k.icon;
            return (
              <Link
                key={k.to}
                to={k.to}
                className="group rounded-xl border border-border/70 bg-card p-5 transition hover:border-brand-red/50 hover:shadow-md"
              >
                <div className="mb-3 flex items-center gap-3">
                  <div className="rounded-lg bg-brand-red-soft p-2 text-brand-red">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-sans text-lg font-bold">{k.titel}</h2>
                </div>
                <p className="font-serif text-sm text-muted-foreground">{rikTextTillPlain(k.beskrivning)}</p>
                <div className="mt-4 inline-flex items-center gap-1 text-sm font-sans font-semibold text-brand-red">
                  Öppna <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </PageContent>
    </>
  );
}
