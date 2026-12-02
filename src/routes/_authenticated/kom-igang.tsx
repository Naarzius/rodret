import { createFileRoute, redirect } from "@tanstack/react-router";

// Kom igång-sidan är borttagen; gamla länkar leds till Hem.
export const Route = createFileRoute("/_authenticated/kom-igang")({
  beforeLoad: () => {
    throw redirect({ to: "/hem" });
  },
});
