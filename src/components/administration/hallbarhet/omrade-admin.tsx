import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OmradeRad, type OmradeAdminRad, type OmradeUtkast } from "./omrade-rad";

const nyckel = ["hallbarhet-admin-omraden"];

export function OmradeAdmin() {
  const qc = useQueryClient();
  const [taBort, setTaBort] = useState<string | null>(null);
  const q = useQuery({
    queryKey: nyckel,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("hallbarhetsomrade")
        .select("id, spar, namn, malbild, mal_2045, beskrivning, aktiv, sortering")
        .order("sortering");
      if (error) throw error;
      return (data ?? []) as OmradeAdminRad[];
    },
  });
  const uppdatera = () => {
    qc.invalidateQueries({ queryKey: nyckel });
    qc.invalidateQueries({ queryKey: ["hallbarhetsomrade"] });
  };

  const spara = async (id: string, v: OmradeUtkast) => {
    const { error } = await supabase.from("hallbarhetsomrade").update({ ...v, namn: v.namn.trim() }).eq("id", id);
    if (error) return void toast.error("Det gick inte att spara området.");
    toast.success("Området är sparat.");
    uppdatera();
  };
  const laggTill = async () => {
    const { error } = await supabase.from("hallbarhetsomrade").insert({
      spar: "social", namn: "Nytt område", nyckel: `omrade_${Date.now()}`, sortering: (q.data?.length ?? 0) + 1, aktiv: false,
    });
    if (error) return void toast.error("Det gick inte att lägga till ett område.");
    toast.success("Ett nytt område finns längst ner. Det är inaktivt tills du slår på det.");
    uppdatera();
  };
  const bekraftaBort = async () => {
    if (!taBort) return;
    const { error } = await supabase.from("hallbarhetsomrade").delete().eq("id", taBort);
    setTaBort(null);
    if (error) return void toast.error("Området används redan av mål eller KPI:er. Stäng av det i stället.");
    toast.success("Området är borttaget.");
    uppdatera();
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Inaktiva områden syns inte i målformuläret, men mål som redan är kopplade behåller sin koppling.</p>
          <Button size="sm" onClick={laggTill}><Plus className="mr-1 h-4 w-4" /> Lägg till område</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                {["Spår", "Namn", "Målbild", "Mål 2045", "Ordning", "Aktivt", ""].map((h, i) => (
                  <th key={i} className="p-1.5 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(q.data ?? []).map((o) => (
                <OmradeRad key={o.id + o.namn + o.aktiv + o.sortering} omrade={o} onSpara={spara} onTaBort={setTaBort} />
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
      <AlertDialog open={!!taBort} onOpenChange={(o) => !o && setTaBort(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ta bort området?</AlertDialogTitle>
            <AlertDialogDescription>Går bara om inga mål är kopplade till det. Vill du behålla historiken, stäng av området i stället.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction onClick={bekraftaBort}>Ta bort</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
