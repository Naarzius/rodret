import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/granskning")({
  component: () => <Navigate to="/affarsplan/granskning/helhetsbild" replace />,
});
