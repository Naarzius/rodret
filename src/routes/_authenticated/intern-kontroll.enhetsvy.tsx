import { createFileRoute, redirect } from "@tanstack/react-router";

/** Slogs ihop med genomförandestatus till "Läget i internkontrollen". */
export const Route = createFileRoute("/_authenticated/intern-kontroll/enhetsvy")({
  beforeLoad: () => {
    throw redirect({ to: "/intern-kontroll/laget" });
  },
  component: () => null,
});
