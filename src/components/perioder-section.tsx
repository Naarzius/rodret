import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { PERIODER, PERIOD_LABEL, type Period } from "@/lib/types";
import { useState } from "react";

export function PerioderSection() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const [ar, setAr] = useState(2027);
  const q = useQuery({
    queryKey: ["period-oppning-admin", ar],
    queryFn: async () => {
      const [o, l] = await Promise.all([
        supabase.from("period_oppning").select("*").eq("ar", ar),
        supabase.from("period_las").select("*").eq("ar", ar),
      ]);
      if (o.error) throw o.error;
      return { oppna: o.data ?? [], last: l.data ?? [] };
    },
  });

  const toggla = async (period: Period, oppna: boolean) => {
    const { data: prof } = await supabase.from("profiles").select("namn").eq("id", perm.realUserId ?? "").maybeSingle();
    const namn = prof?.namn ?? null;
    await supabase.from("period_las").delete().eq("ar", ar).eq("period", period);
    await supabase.from("period_oppning").delete().eq("ar", ar).eq("period", period);
    const { error } = oppna
      ? await supabase.from("period_oppning").insert({ ar, period, oppnad_av: perm.realUserId, oppnad_av_namn: namn })
      : { error: null };
    if (error) return toast.error("Kunde inte ändra perioden", { description: error.message });
    toast.success(`${PERIOD_LABEL[period]} ${ar} är ${oppna ? "öppen" : "stängd"}`);
    qc.invalidateQueries({ queryKey: ["period-oppning-admin"] });
    qc.invalidateQueries({ queryKey: ["period-oppen"] });
    qc.invalidateQueries({ queryKey: ["period-las"] });
  };

  return (
    <Card className="mb-8 border-border/70">
      <CardContent className="p-6">
        <div className="mb-1 flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold">Öppna och stäng perioder</h2>
          <select className="rounded-md border bg-background px-2 py-1 text-sm" value={ar} onChange={(e) => setAr(Number(e.target.value))}>
            {[2027, 2028, 2029].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Du styr helt själv. En period är stängd tills du öppnar den här. Deadlines påverkar inte om perioden är öppen.
        </p>
        <ul className="divide-y">
          {PERIODER.map((p) => {
            const oppen = !!q.data?.oppna.some((r) => r.period === p) && !q.data?.last.some((r) => r.period === p);
            return (
              <li key={p} className="flex items-center justify-between py-3">
                <span className="font-medium">{PERIOD_LABEL[p]}</span>
                <label className="flex items-center gap-3 text-sm">
                  <span className={oppen ? "text-foreground" : "text-muted-foreground"}>{oppen ? "Öppen för rapportering" : "Stängd"}</span>
                  <Switch checked={oppen} disabled={!perm.isAdmin || q.isLoading} onCheckedChange={(v) => toggla(p, v)} />
                </label>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
