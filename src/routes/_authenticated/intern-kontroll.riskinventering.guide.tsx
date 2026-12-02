import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/intern-kontroll/riskinventering/guide")({
  validateSearch: (s: Record<string, unknown>) => {
    const n = Number(s["steg"]);
    return Number.isFinite(n) && n > 0 ? { steg: Math.floor(n) } : {};
  },
  beforeLoad: ({ search }) => { throw redirect({ to: "/intern-kontroll/arsprocessen", search: { del: "risker", ...(search.steg ? { steg: search.steg } : {}) }, replace: true }); },
  head: () => ({ meta: [
    { title: "Riskguiden | Rodret Organisationen" },
    { name: "description", content: "Riskguiden finns i den samlade vägledningen för internkontroll i Rodret." },
    { property: "og:title", content: "Riskguiden | Rodret Organisationen" },
    { property: "og:description", content: "Samlad vägledning för internkontroll i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});
