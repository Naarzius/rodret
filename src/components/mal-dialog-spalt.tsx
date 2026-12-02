import { MessageSquare } from "lucide-react";
import { MalChatt } from "@/components/mal-chatt";
import { useAuth } from "@/hooks/use-auth";

export function MalDialogSpalt({ malId, motpart = "Målgranskarna" }: { malId: string; motpart?: string }) {
  const { user } = useAuth();
  return (
    <aside className="flex h-[650px] min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card lg:sticky lg:top-6 lg:h-[calc(100dvh-120px)] lg:max-h-[900px]" aria-label="Dialog om målet">
      <h2 className="flex items-center gap-2 border-b border-border p-4 text-base font-semibold"><MessageSquare className="h-4 w-4 text-brand-teal" />Dialog med {motpart}</h2>
      <MalChatt malId={malId} userId={user?.id ?? ""} userNamn={user?.email?.split("@")[0] ?? ""}
        onTillbaka={() => {}} onOppnaMal={() => {}} motpartNamn={motpart} visaNavigering={false} />
    </aside>
  );
}