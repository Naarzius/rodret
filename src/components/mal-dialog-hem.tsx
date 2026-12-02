import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, MessageSquare, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { tidSedan } from "@/components/mal-chatt";
import { rikTextTillPlain } from "@/lib/rik-text";
import type { Verksamhetsmal } from "@/lib/data";

export function MalDialogHem({ mal, ar, enhet, laddar }: {
  mal: Verksamhetsmal[]; ar: number; enhet: string; laddar: boolean;
}) {
  const { userId, isImpersonating } = usePermissions();
  const qc = useQueryClient();
  const [sok, setSok] = useState("");
  const ids = mal.map((m) => m.id).sort();
  const samtal = useQuery({
    queryKey: ["hem-mal-dialog", userId, ar, ids.join(",")],
    enabled: !!userId && ids.length > 0,
    refetchInterval: 30_000,
    queryFn: async () => {
      const senaste = new Map<string, { meddelande: string; forfattare_namn: string | null; created_at: string }>();
      const olasta = new Map<string, number>();
      if (!userId) return { senaste, olasta };
      for (let start = 0; start < ids.length; start += 100) {
        const batch = ids.slice(start, start + 100);
        const { data: notiser, error } = await supabase.from("notifikation")
          .select("mal_id").eq("user_id", userId).in("mal_id", batch)
          .eq("typ", "ny_kommentar").is("last_at", null);
        if (error) throw error;
        for (const n of notiser ?? []) {
          if (n.mal_id) olasta.set(n.mal_id, (olasta.get(n.mal_id) ?? 0) + 1);
        }
        for (let offset = 0; ; offset += 1000) {
          const { data, error: kommentarFel } = await supabase.from("mal_kommentar")
            .select("id, mal_id, meddelande, forfattare_namn, created_at")
            .in("mal_id", batch)
            .order("created_at", { ascending: false }).order("id")
            .range(offset, offset + 999);
          if (kommentarFel) throw kommentarFel;
          for (const k of data ?? []) if (!senaste.has(k.mal_id)) senaste.set(k.mal_id, k);
          if (!data || data.length < 1000) break;
        }
      }
      return { senaste, olasta };
    },
  });
  const last = useMutation({
    mutationFn: async (malId: string) => {
      if (!userId || isImpersonating) return;
      const { error } = await supabase.from("notifikation")
        .update({ last_at: new Date().toISOString() }).eq("user_id", userId)
        .eq("mal_id", malId).eq("typ", "ny_kommentar").is("last_at", null);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hem-mal-dialog"] });
      qc.invalidateQueries({ queryKey: ["chef-dialog"] });
      qc.invalidateQueries({ queryKey: ["notiser"] });
      qc.invalidateQueries({ queryKey: ["notiser-hem"] });
    },
  });
  const rader = mal.filter((m) => m.titel.toLocaleLowerCase("sv").includes(sok.toLocaleLowerCase("sv")))
    .sort((a, b) => {
      const nytt = (samtal.data?.olasta.get(b.id) ?? 0) - (samtal.data?.olasta.get(a.id) ?? 0);
      if (nytt) return nytt;
      const tid = (samtal.data?.senaste.get(b.id)?.created_at ?? "").localeCompare(samtal.data?.senaste.get(a.id)?.created_at ?? "");
      return tid || a.titel.localeCompare(b.titel, "sv");
    });
  const antalNya = [...(samtal.data?.olasta.values() ?? [])].reduce((summa, n) => summa + n, 0);
  return (
    <section className="mb-8 border-y border-border py-6" aria-label="Dialog om våra mål">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-sans text-xl font-bold">
            <MessageSquare className="h-5 w-5 text-primary" />Dialog om våra mål
            {antalNya > 0 && <span className="rounded-full bg-primary px-2 py-1 text-xs text-primary-foreground">{antalNya} olästa</span>}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{enhet} · {ar} · {mal.length} mål</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Sök mål i dialogen" placeholder="Sök mål…" value={sok} onChange={(e) => setSok(e.target.value)} className="pl-9" />
        </div>
      </div>
      {samtal.isError && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-sm text-destructive">Meddelandena kunde inte hämtas. Målen går fortfarande att öppna.<Button variant="outline" size="sm" onClick={() => samtal.refetch()}>Försök igen</Button></div>}
      {laddar ? <p className="py-4 text-sm text-muted-foreground">Hämtar mål…</p> : (
        <div className="max-h-96 overflow-y-auto divide-y divide-border">
          {rader.map((m) => {
            const senaste = samtal.data?.senaste.get(m.id);
            const olasta = samtal.data?.olasta.get(m.id) ?? 0;
            return <Link key={m.id} to="/mal/$malId" params={{ malId: m.id }} onClick={() => { if (olasta > 0) last.mutate(m.id); }} className="group flex items-center gap-4 rounded-md px-2 py-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className="font-semibold group-hover:text-primary">{m.titel}</span>{olasta > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{olasta} olästa</span>}{m.status === "avvisad" && <span className="text-xs font-medium text-primary">Behöver kompletteras</span>}</div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{senaste ? `${senaste.forfattare_namn ?? "Målgranskarna"}: ${rikTextTillPlain(senaste.meddelande)}` : samtal.isPending && ids.length > 0 ? "Hämtar samtalet…" : "Ingen dialog ännu"}</p>
                {senaste && <p className="mt-1 text-xs text-muted-foreground">{tidSedan(senaste.created_at)}</p>}
              </div>
              <span className="hidden shrink-0 text-sm font-semibold text-primary sm:block">Mål och dialog</span><ArrowRight className="h-4 w-4 shrink-0 text-primary" />
            </Link>;
          })}
          {rader.length === 0 && <p className="py-5 text-sm text-muted-foreground">{mal.length === 0 ? "Inga registrerade mål för den valda enheten och året ännu." : "Inga mål matchar din sökning."}</p>}
        </div>
      )}
    </section>
  );
}