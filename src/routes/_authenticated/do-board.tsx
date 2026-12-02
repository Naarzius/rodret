import { createFileRoute } from "@tanstack/react-router";
import { DoBoard } from "@/components/do-board";
import { PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/_authenticated/do-board")({
  head: () => ({
    meta: [
      { title: "Do-board — Rodret" },
      {
        name: "description",
        content:
          "Personlig arbetsyta i Rodret med kolumner, checklistor, deadlines och automatiska uppgifter från mål och internkontroll.",
      },
      { property: "og:title", content: "Do-board — Rodret" },
      {
        property: "og:description",
        content: "Håll ordning på dina uppgifter kopplade till mål, aktiviteter och risker.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DoBoardSida,
});

function DoBoardSida() {
  return (
    <div className="space-y-6">
      <PageHeader
        fluid
        eyebrow="Att göra"
        title="Do-board"
        description="Dina personliga och gemensamma boards. Kort skapas automatiskt från dina mål, aktiviteter och internkontroll och hamnar alltid på din standardboard. Du kan också lägga till egna kort."
      />
      <DoBoard />
    </div>
  );
}
