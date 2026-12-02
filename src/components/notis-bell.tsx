import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { Bell, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { sv } from "date-fns/locale";
import { notisSokvag } from "@/lib/notis-regler";

type Notis = {
  id: string;
  typ: string;
  titel: string;
  meddelande: string | null;
  mal_id: string | null;
  lank?: string | null;
  last_at: string | null;
  created_at: string;
};

async function fetchNotiser(userId: string): Promise<Notis[]> {
  const { data, error } = await supabase
    .from("notifikation")
    .select("id, typ, titel, meddelande, mal_id, lank, last_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []) as Notis[];
}

/** Notiser för inloggad användare, med åtgärder. */
export function useNotiser() {
  const { userId } = usePermissions();
  const user = userId ? { id: userId } : null;
  const qc = useQueryClient();
  const notiser = useQuery({
    queryKey: ["notiser", user?.id],
    queryFn: () => user?.id ? fetchNotiser(user.id) : Promise.resolve([]),
    enabled: !!user?.id,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel(`notiser-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifikation", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["notiser"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, qc]);

  const olasta = (notiser.data ?? []).filter((n) => !n.last_at);
  const antal = olasta.length;

  const markera = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("notifikation").update({ last_at: new Date().toISOString() }).eq("id", id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notiser"] }),
  });

  const markeraAlla = useMutation({
    mutationFn: async () => {
      if (!user?.id) return;
      await supabase
        .from("notifikation")
        .update({ last_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .is("last_at", null);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notiser"] }),
  });

  const taBort = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("notifikation").delete().eq("id", id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notiser"] }),
  });

  return { notiser: notiser.data ?? [], antal, markera, markeraAlla, taBort };
}

/** Rutan "Nytt sedan sist" på Hem – visas bara när det finns olästa notiser. */
export function NotisPanel() {
  const { notiser, antal, markera, markeraAlla, taBort } = useNotiser();
  const olasta = notiser.filter((n) => !n.last_at);
  if (antal === 0) return null;
  return (
    <div className="mb-8 rounded-xl border border-border/60 bg-card">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <h2 className="flex items-center gap-2 font-sans text-base font-bold">
          <Bell className="h-4 w-4 text-brand-red" /> Nytt sedan sist
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-[10px] font-semibold text-primary-foreground">
            {antal}
          </span>
        </h2>
        <Button size="sm" variant="ghost" onClick={() => markeraAlla.mutate()}>
          <Check className="mr-1 h-3.5 w-3.5" /> Markera alla som lästa
        </Button>
      </div>
      <ul className="divide-y divide-border/60">
        {olasta.map((n) => (
          <li key={n.id} className="group flex items-start gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
                <a href={notisSokvag(n)} onClick={() => markera.mutate(n.id)} className="block hover:underline">
                  <div className="text-sm font-semibold">{n.titel}</div>
                </a>
              {n.meddelande && <div className="mt-0.5 line-clamp-4 whitespace-pre-line text-xs text-muted-foreground">{n.meddelande}</div>}
              <div className="mt-1 text-[11px] text-muted-foreground">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: sv })}
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={() => markera.mutate(n.id)} title="Markera som läst" aria-label="Markera som läst">
              <Check className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={() => taBort.mutate(n.id)} aria-label="Ta bort">
              <X className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
