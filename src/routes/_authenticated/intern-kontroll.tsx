import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { PageHeader, PageContent } from "@/components/page-header";

export const Route = createFileRoute("/_authenticated/intern-kontroll")({
  component: InternKontrollLayout,
});

type HeaderInfo = { title: string; description: string };

const HEADERS: { match: (p: string) => boolean; header: HeaderInfo }[] = [
  {
    match: (p) => p.includes("/arsprocessen"),
    header: {
      title: "Så arbetar vi med internkontroll",
      description: "Årets gång, filmer och guider – samlat stöd för risker, kontroller, åtgärder och uppföljning.",
    },
  },
  {
    match: (p) => p.endsWith("/risk/ny"),
    header: {
      title: "Identifiera risker",
      description:
        "Följ guiden: välj enhet, beskriv risken och bedöm sannolikhet och konsekvens. Internkontrollansvarig avgör sedan vad som tas upp i internkontrollplanen.",
    },
  },
  {
    match: (p) => p.includes("/risk/"),
    header: {
      title: "Riskdetaljer",
      description:
        "Se och redigera riskens bedömning, koppling till verksamhetsmål samt planerade åtgärder.",
    },
  },
  {
    match: (p) => p.includes("/beredning"),
    header: {
      title: "Granska risker",
      description:
        "Alla risker som enheterna registrerat. Bered dem, lyft till ledningsgruppen och dokumentera beslutet.",
    },
  },
  {
    match: (p) => p.includes("/riskanalys"),
    header: {
      title: "Riskanalys",
      description:
        "Riskmatris, hierarki och tabell över alla registrerade risker med koppling till åtgärder och internkontrollplanen.",
    },
  },
  {
    match: (p) => p.includes("/kontrollmoment"),
    header: {
      title: "Kontrollmoment",
      description:
        "Planera och genomför kontroller kopplade till riskerna — dokumentera resultat och avvikelser.",
    },
  },
  {
    match: (p) => p.includes("/atgarder"),
    header: {
      title: "Åtgärder",
      description:
        "Följ upp de åtgärder som beslutats utifrån riskanalys och genomförda kontroller.",
    },
  },
  {
    match: (p) => p.includes("/foljupp"),
    header: {
      title: "Följ upp risker",
      description:
        "Genomför kontroller och vidta åtgärder — här samlas det löpande uppföljningsarbetet i internkontrollen.",
    },
  },
  {
    match: (p) => p.includes("/plan/"),
    header: {
      title: "Internkontrollplan",
      description: "Innehållet i planen — risker, kontrollmoment och åtgärder för vald enhet och år.",
    },
  },
  {
    match: (p) => p.includes("/planer"),
    header: {
      title: "Internkontrollplaner",
      description: "Översikt över internkontrollplaner per enhet och år.",
    },
  },
  {
    match: (p) => p.includes("/laget"),
    header: {
      title: "Läget i internkontrollen",
      description:
        "Årets kontroller kvartal för kvartal och enhet för enhet — vad som är genomfört, vad som ligger efter och var avvikelser saknar åtgärd.",
    },
  },

  {
    match: (p) => p.includes("/koncern"),
    header: {
      title: "Rapporter",
      description:
        "Samlad bild av internkontrollen för hela Organisationen — riskområde mot enhet, avvikelser och nedladdningsbar halvårs- eller helårsrapport.",
    },
  },
  {
    match: (p) => p.includes("/arsavslut"),
    header: {
      title: "Avsluta internkontrollåret",
      description:
        "Fem steg som stänger årets internkontroll: läget, Rodrets samlade analys, helårsrapport, ledningens godkännande och kvarstående åtgärder vidare till nästa år.",
    },
  },
];


const DEFAULT_HEADER: HeaderInfo = {
  title: "Vad vill du göra?",
  description:
    "Registrera nya risker, följ upp riskanalysen, hantera kontrollmoment och åtgärder — en strukturerad årscykel som kopplas till organisationsenhet och verksamhetsmål.",
};

function InternKontrollLayout() {
  const { pathname } = useLocation();
  const header = HEADERS.find((h) => h.match(pathname))?.header ?? DEFAULT_HEADER;

  // Kontrollkortet är en egen arbetsyta i full bredd med egen sticky header.
  if (pathname.includes("/kontroll/")) return <Outlet />;

  return (
    <>
      <PageHeader eyebrow="Intern kontroll" title={header.title} description={header.description} />
      <PageContent>
        <Outlet />
      </PageContent>
    </>
  );
}
