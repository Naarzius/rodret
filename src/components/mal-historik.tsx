import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { History, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { sv } from "date-fns/locale";

type Rad = {
  id: string;
  handelse: string;
  falt: string | null;
  fran_varde: string | null;
  till_varde: string | null;
  utford_av_namn: string | null;
  created_at: string;
};

async function fetchHistorik(malId: string): Promise<Rad[]> {
  const { data, error } = await supabase
    .from("mal_historik")
    .select("id, handelse, falt, fran_varde, till_varde, utford_av_namn, created_at")
    .eq("mal_id", malId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export function MalHistorik({ malId }: { malId: string }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["mal-historik", malId], queryFn: () => fetchHistorik(malId) });
  const rader = q.data ?? [];

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-6">
    <Card>
      <CollapsibleTrigger asChild>
        <button type="button" className="flex w-full items-center gap-2 p-4 text-left">
          <History className="h-4 w-4 text-muted-foreground" />
          <span className="font-sans text-base font-semibold">Historik ({rader.length})</span>
          <ChevronDown className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
      <CardContent className="pt-0">
        {rader.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga händelser loggade än.</p>
        ) : (
          <ol className="relative ml-3 space-y-3 border-l border-border pl-4">
            {rader.map((r) => (
              <li key={r.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-red" />
                <div className="text-sm">
                  <span className="font-sans font-semibold">{r.handelse}</span>
                  {r.fran_varde && r.till_varde && (
                    <span className="ml-2 text-muted-foreground">
                      <span className="line-through">{r.fran_varde}</span>
                      {" → "}
                      <span className="text-foreground">{r.till_varde}</span>
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {r.utford_av_namn ?? "Systemet"} ·{" "}
                  {format(new Date(r.created_at), "d MMM yyyy HH:mm", { locale: sv })}
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
      </CollapsibleContent>
    </Card>
    </Collapsible>
  );
}
