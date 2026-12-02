import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/mal/$malId/redigera")({
  head: () => ({ meta: [
    { title: "Öppna målredigering | Rodret Organisationen" },
    { name: "description", content: "Öppna redigeringen av verksamhetsmålet i Rodret." },
    { property: "og:title", content: "Öppna målredigering | Rodret Organisationen" },
    { property: "og:description", content: "Öppna redigeringen av verksamhetsmålet i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/mal/redigera/$malId", params: { malId: params.malId } });
  },
  component: () => null,
});
