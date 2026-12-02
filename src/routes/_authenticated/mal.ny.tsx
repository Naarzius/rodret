import { createFileRoute } from "@tanstack/react-router";
import { MalRegistrering } from "@/components/mal-registrering";

export const Route = createFileRoute("/_authenticated/mal/ny")({
  head: () => ({ meta: [
    { title: "Nytt verksamhetsmål | Rodret Organisationen" },
    { name: "description", content: "Registrera mål för din enhet eller ditt delområde." },
    { property: "og:title", content: "Nytt verksamhetsmål | Rodret Organisationen" },
    { property: "og:description", content: "Registrera mål för din enhet eller ditt delområde." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { affars?: string; omrade?: string; delomrade?: string } => ({
    affars: typeof s.affars === "string" ? s.affars : undefined,
    omrade: typeof s.omrade === "string" ? s.omrade : undefined,
    delomrade: typeof s.delomrade === "string" ? s.delomrade : undefined,
  }),
  component: NyttMal,
});

function NyttMal() {
  const search = Route.useSearch();
  return <MalRegistrering search={search} />;
}
