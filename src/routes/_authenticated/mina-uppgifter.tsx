import { createFileRoute, redirect } from "@tanstack/react-router";

// Mina uppgifter ligger nu på Hem.
export const Route = createFileRoute("/_authenticated/mina-uppgifter")({
  beforeLoad: () => {
    throw redirect({ to: "/hem" });
  },
});
