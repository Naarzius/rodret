import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Period } from "@/lib/types";

export function usePeriodLas(ar: number, period: Period) {
  return useQuery({
    queryKey: ["period-las", ar, period],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("period_las")
        .select("*")
        .eq("ar", ar)
        .eq("period", period)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function PeriodLasKnapp({ ar, period, etikett }: { ar: number; period: Period; etikett: string }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const las = usePeriodLas(ar, period);
  if (!perm.isAdmin) return null;
  const last = !!las.data;

  const toggla = async () => {
    if (last) {
      const { error } = await supabase.from("period_las").delete().eq("ar", ar).eq("period", period);
      if (error) return toast.error("Kunde inte låsa upp", { description: error.message });
      toast.success(`${etikett} är upplåst`);
    } else {
      const { data: prof } = await supabase.from("profiles").select("namn").eq("id", perm.realUserId ?? "").maybeSingle();
      const { error } = await supabase.from("period_las").insert({
        ar, period, last_av: perm.realUserId, last_av_namn: prof?.namn ?? null,
      });
      if (error) return toast.error("Kunde inte låsa", { description: error.message });
      toast.success(`${etikett} är låst för alla enheter`);
    }
    qc.invalidateQueries({ queryKey: ["period-las"] });
    qc.invalidateQueries({ queryKey: ["period-oppen"] });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={last ? "default" : "outline"} size="sm">
          {last ? <LockOpen className="mr-1.5 h-4 w-4" /> : <Lock className="mr-1.5 h-4 w-4" />}
          {last ? "Lås upp perioden" : "Lås perioden"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{last ? `Lås upp ${etikett}?` : `Lås ${etikett}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {last
              ? "Enheterna kan då ändra trafikljus, kommentarer, ekonomikommentarer och nyckeltal för perioden igen."
              : "Perioden låses för samtliga enheter och på bolagsnivå. Ingen kan längre ändra trafikljus, kommentarer, ekonomikommentarer eller nyckeltal för perioden. Du kan låsa upp igen senare."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={toggla}>{last ? "Lås upp" : "Lås perioden"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PeriodLasBanner({ ar, period, etikett }: { ar: number; period: Period; etikett: string }) {
  const las = usePeriodLas(ar, period);
  if (!las.data) return null;
  return (
    <div className="flex items-center gap-2 border-l-4 border-l-brand-red bg-muted/50 px-4 py-2.5 font-sans text-sm">
      <Lock className="h-4 w-4 shrink-0 text-brand-red" />
      <span>
        <strong>{etikett} är låst.</strong> Ingen rapportering är möjlig för perioden
        {las.data.last_av_namn ? ` · låst av ${las.data.last_av_namn}` : ""}
        {" · "}{new Date(las.data.last_at).toLocaleDateString("sv-SE")}
      </span>
    </div>
  );
}

/** Sant när perioden är öppen för rapportering (styrs av deadlines och administratörens lås). */
export function usePeriodOppen(ar: number, period: Period) {
  return useQuery({
    queryKey: ["period-oppen", ar, period],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("period_oppen", { _ar: ar, _period: period });
      if (error) throw error;
      return data as boolean;
    },
    staleTime: 60_000,
  });
}

export function PeriodOppenKnapp({ ar, period, etikett }: { ar: number; period: Period; etikett: string }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const oppen = usePeriodOppen(ar, period);
  if (!perm.isAdmin || oppen.data === undefined) return null;
  const arOppen = oppen.data;

  const toggla = async () => {
    const { data: prof } = await supabase.from("profiles").select("namn").eq("id", perm.realUserId ?? "").maybeSingle();
    const namn = prof?.namn ?? null;
    if (arOppen) {
      await supabase.from("period_oppning").delete().eq("ar", ar).eq("period", period);
      const { error } = await supabase.from("period_las").insert({ ar, period, last_av: perm.realUserId, last_av_namn: namn });
      if (error) return toast.error("Kunde inte stänga perioden", { description: error.message });
      toast.success(`${etikett} är stängd`);
    } else {
      await supabase.from("period_las").delete().eq("ar", ar).eq("period", period);
      const { error } = await supabase.from("period_oppning").insert({ ar, period, oppnad_av: perm.realUserId, oppnad_av_namn: namn });
      if (error) return toast.error("Kunde inte låsa upp perioden", { description: error.message });
      toast.success(`${etikett} är upplåst`);
    }
    qc.invalidateQueries({ queryKey: ["period-oppen"] });
    qc.invalidateQueries({ queryKey: ["period-las"] });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          {arOppen ? <Lock className="mr-1.5 h-4 w-4" /> : <LockOpen className="mr-1.5 h-4 w-4" />}
          {arOppen ? "Stäng perioden" : "Lås upp perioden"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{arOppen ? `Stäng ${etikett}?` : `Lås upp ${etikett}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {arOppen
              ? "Ingen kan längre rapportera eller rätta i perioden förrän den låses upp igen."
              : "Perioden öppnas för rapportering för alla enheter tills du stänger den igen. Tänk på att stänga den när rättelsen är klar."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={toggla}>{arOppen ? "Stäng perioden" : "Lås upp"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PeriodOppenBanner({ ar, period, etikett }: { ar: number; period: Period; etikett: string }) {
  const oppen = usePeriodOppen(ar, period);
  if (oppen.data !== false) return null;
  return (
    <div className="mb-6 flex items-center gap-2 border-l-4 border-l-brand-red bg-muted/50 px-4 py-2.5 font-sans text-sm">
      <Lock className="h-4 w-4 shrink-0 text-brand-red" />
      <span>
        <strong>{etikett} är stängd.</strong> Du kan läsa allt, men inget går att ändra. Välj perioden som är öppen för rapportering.
      </span>
    </div>
  );
}
