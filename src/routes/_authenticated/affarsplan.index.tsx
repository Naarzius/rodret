import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/affarsplan/")({
  component: () => <Navigate to="/affarsplan/granskning/helhetsbild" replace />,
});
