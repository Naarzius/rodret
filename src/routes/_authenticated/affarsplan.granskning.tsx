import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/affarsplan/granskning")({
  component: GranskningLayout,
});

function GranskningLayout() {
  const { pathname } = useLocation();
  const helhetsbild = pathname.endsWith("/helhetsbild");
  const dialog = pathname.endsWith("/dialog");
  return (
    <>
      {(dialog || helhetsbild) && <div className="mb-6">
          <h2 className="text-2xl font-bold">{dialog ? "Dialog om målen" : helhetsbild ? "Strategisk överblick" : "Granskning"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{dialog ? "Enheter · Målsamtal · Nya svar" : helhetsbild ? "Affärsplan · Målområden · Affärsmål · Hållbarhet" : "Inskickade mål · Kompletteringar · Godkända mål"}</p>
      </div>}
      <Outlet />
    </>
  );
}
