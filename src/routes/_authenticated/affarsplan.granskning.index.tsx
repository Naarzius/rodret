import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/affarsplan/granskning/")({
  head: () => ({ meta: [
    { title: "Målöverblick | Rodret Organisationen" },
    { name: "description", content: "Överblick över Organisationen:s verksamhetsmål, affärsplan och hållbarhet i Rodret." },
    { property: "og:title", content: "Målöverblick | Rodret Organisationen" },
    { property: "og:description", content: "Överblick över Organisationen:s verksamhetsmål, affärsplan och hållbarhet i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Navigate to="/affarsplan/granskning/helhetsbild" replace />,
});
