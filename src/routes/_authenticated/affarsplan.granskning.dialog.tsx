import { createFileRoute } from "@tanstack/react-router";
import { NyaSvarPanel } from "@/components/nya-svar-panel";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { useAktivtAr } from "@/lib/verksamhetsar";

export const Route = createFileRoute("/_authenticated/affarsplan/granskning/dialog")({
  head: () => ({ meta: [
    { title: "Dialog om målen | Rodret Organisationen" },
    { name: "description", content: "Samlade samtal mellan målgranskare och enheter om årets verksamhetsmål i Rodret." },
    { property: "og:title", content: "Dialog om målen | Rodret Organisationen" },
    { property: "og:description", content: "Samlade samtal mellan målgranskare och enheter om årets verksamhetsmål i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MalDialogPage,
});

function MalDialogPage() {
  const [ar] = useAffarsplanAr(useAktivtAr());
  return <NyaSvarPanel key={ar} ar={ar} inline />;
}