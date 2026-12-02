import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HallbarhetsOmrade } from "@/lib/hallbarhet";
import type { StyrandeKrav } from "@/lib/styrande-dokument";

type Props = { dokumentId: string; krav: StyrandeKrav | null; omraden: HallbarhetsOmrade[]; onClose: () => void };

export function KravDialog({ dokumentId, krav, omraden, onClose }: Props) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nyckel: krav?.nyckel ?? "", text: krav?.text ?? "", malvarde: krav?.malvarde ?? "",
    malar: krav?.malar ? String(krav.malar) : "", omrade: krav?.hallbarhetsomrade_id ?? "ingen",
  });
  const [sparar, setSparar] = useState(false);

  async function spara() {
    if (!f.text.trim()) return toast.error("Skriv kravets text");
    setSparar(true);
    const rad = {
      dokument_id: dokumentId, nyckel: f.nyckel || null, text: f.text.trim(), malvarde: f.malvarde || null,
      malar: f.malar ? Number(f.malar) : null, hallbarhetsomrade_id: f.omrade === "ingen" ? null : f.omrade,
    };
    const { error } = krav
      ? await supabase.from("styrande_krav").update(rad).eq("id", krav.id)
      : await supabase.from("styrande_krav").insert({ ...rad, sortering: 999 });
    setSparar(false);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["styrande-dokument"] });
    onClose();
  }

  async function taBort() {
    if (!krav || !confirm("Ta bort kravet?")) return;
    const { error } = await supabase.from("styrande_krav").delete().eq("id", krav.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["styrande-dokument"] });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{krav ? "Ändra krav" : "Lägg till krav"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Beteckning</Label><Input value={f.nyckel} onChange={(e) => setF({ ...f, nyckel: e.target.value })} placeholder="t.ex. Mål C" /></div>
          <div><Label>Kravet ordagrant</Label><Textarea rows={4} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Målvärde</Label><Input value={f.malvarde} onChange={(e) => setF({ ...f, malvarde: e.target.value })} /></div>
            <div><Label>Målår</Label><Input type="number" value={f.malar} onChange={(e) => setF({ ...f, malar: e.target.value })} /></div>
          </div>
          <div><Label>Hållbarhetsområde</Label>
            <Select value={f.omrade} onValueChange={(v) => setF({ ...f, omrade: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ingen">Inget område</SelectItem>
                {omraden.map((o) => <SelectItem key={o.id} value={o.id}>{o.namn}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2">
          {krav && <Button variant="ghost" onClick={taBort}>Ta bort</Button>}
          <Button onClick={spara} disabled={sparar}>Spara</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
