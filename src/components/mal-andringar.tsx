import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { nyaMalAndringar } from "@/lib/mal-redigering";

export function MalAndringar({ malId, inskickadAt, granskadAt }: { malId: string; inskickadAt: string | null; granskadAt?: string | null }) {
  const q = useQuery({
    queryKey: ["mal-andringar", malId, inskickadAt, granskadAt],
    refetchInterval: 15000,
    queryFn: async () => {
      const feedback = await supabase.rpc("mal_senaste_aterkoppling", { _mal_id: malId });
      if (feedback.error) throw feedback.error;
      const senaste = [feedback.data, granskadAt].filter((s): s is string => !!s).sort().at(-1);
      const efter = senaste ?? inskickadAt;
      if (!efter) return { rader: [], feedback: false };
      const r = await supabase.from("mal_historik").select("id, handelse, falt, created_at, utford_av_namn")
        .eq("mal_id", malId).gt("created_at", efter).order("created_at", { ascending: false }).limit(100);
      if (r.error) throw r.error;
      return { rader: nyaMalAndringar(r.data ?? [], efter), feedback: !!senaste };
    },
  });
  if (q.isError) return <p className="text-sm text-muted-foreground">Ändringshistoriken kunde inte hämtas.</p>;
  if (!q.data?.rader.length) return null;
  const senaste = q.data.rader[0];
  if (!senaste) return null;
  return (
    <section className="mb-4 border-l-4 border-brand-teal bg-muted/40 p-4" aria-label="Ändringar i målet">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><Clock className="h-4 w-4 text-brand-teal" />
        {q.data.feedback ? "Ändrat efter senaste återkopplingen" : "Kompletterat efter inskickning"}
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">Senast {new Date(senaste.created_at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })} · {senaste.utford_av_namn ?? "En målredigerare"}</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {[...new Set(q.data.rader.map((r) => r.handelse))].map((h) => <li key={h}>{h}</li>)}
      </ul>
    </section>
  );
}