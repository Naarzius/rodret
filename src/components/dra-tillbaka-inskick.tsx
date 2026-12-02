import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Verksamhetsmal } from "@/lib/data";

/** Dra tillbaka ett inskickat (ej godkänt) mål så att det blir utkast och kan redigeras igen. */
export function DraTillbakaInskick({ mal, kompakt = false }: { mal: Verksamhetsmal; kompakt?: boolean }) {
  const { user } = useAuth();
  const perm = usePermissions();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (mal.status !== "inskickad" || !perm.kanRedigeraMalI(mal.enhet_id, mal.delomrade_id)) return null;

  const dra = async () => {
    setBusy(true);
    const { data, error } = await supabase
      .from("verksamhetsmal")
      .update({ status: "utkast", inskickad_at: null })
      .eq("id", mal.id)
      .eq("status", "inskickad")
      .select("id");
    if (!error && data?.length && user) {
      await supabase.from("mal_kommentar").insert({ mal_id: mal.id, forfattare_id: user.id, typ: "kommentar", meddelande: "Inskicket drogs tillbaka – målet är utkast igen." });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte dra tillbaka", { description: error.message });
    if (!data?.length) return toast.info("Målet har redan granskats och kan inte dras tillbaka.");
    toast.success("Inskicket är tillbakadraget – du kan redigera målet igen");
    qc.invalidateQueries({ queryKey: ["mal-lista"] });
    qc.invalidateQueries({ queryKey: ["mal", mal.id] });
    qc.invalidateQueries({ queryKey: ["kommentarer", mal.id] });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" className={kompakt ? "h-8" : ""} disabled={busy}>
          <Undo2 className="mr-1.5 h-4 w-4" /> Dra tillbaka inskick
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Dra tillbaka inskicket?</AlertDialogTitle>
          <AlertDialogDescription>
            Målet blir ett utkast igen och tas bort från Målgranskarnas granskning. Du kan sedan redigera och skicka in det på nytt.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={dra}>Dra tillbaka</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
