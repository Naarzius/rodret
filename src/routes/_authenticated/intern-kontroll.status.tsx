import { createFileRoute, redirect } from "@tanstack/react-router";

/** Slogs ihop med årsöversikten till "Läget i internkontrollen". */
export const Route = createFileRoute("/_authenticated/intern-kontroll/status")({
  beforeLoad: () => {
    throw redirect({ to: "/intern-kontroll/laget" });
  },
  component: () => null,
});
