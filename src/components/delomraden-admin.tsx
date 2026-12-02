import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Layers } from "lucide-react";
import { useDelomraden, sparaDelomrade, taBortDelomrade, type Delomrade } from "@/lib/delomraden";
import { fetchTeam } from "@/lib/data";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

export function DelomradenAdmin({ enhetId }: { enhetId: string }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const omraden = useDelomraden();
  const team = useQuery({ queryKey: ["team", enhetId], queryFn: () => fetchTeam(enhetId), enabled: !!enhetId });
  const [redigerar, setRedigerar] = useState<Partial<Delomrade> | null>(null);
  const [bort, setBort] = useState<Delomrade | null>(null);
  const [busy, setBusy] = useState(false);
  const val = (omraden.data ?? []).filter((d) => d.enhet_id === enhetId);
  if (!perm.arEnhetschef(enhetId)) return null;
  const spara = async () => {
    if (!redigerar?.namn?.trim()) return;
    setBusy(true);
    try {
      await sparaDelomrade({ id: redigerar.id, enhet_id: enhetId, namn: redigerar.namn.trim(), ansvarig_user_id: redigerar.ansvarig_user_id || null });
      await qc.invalidateQueries({ queryKey: ["delomraden"] });
      setRedigerar(null);
      toast.success("Delområdet är sparat.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Kunde inte spara delområdet."); }
    finally { setBusy(false); }
  };
  const taBort = async () => {
    if (!bort) return;
    setBusy(true);
    try {
      await taBortDelomrade(bort.id);
      await qc.invalidateQueries({ queryKey: ["delomraden"] });
      setBort(null);
      toast.success("Delområdet är borttaget.");
    } catch { toast.error("Delområdet kan inte tas bort om mål eller målverkstäder är kopplade till det."); }
    finally { setBusy(false); }
  };
  return <details key={enhetId} open={val.length > 0 ? true : undefined} className="my-6 border-y border-border py-5">
    <summary className="cursor-pointer font-sans text-lg font-bold">Delområden (valfritt)</summary>
    <section className="mt-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-sans text-lg font-bold"><Layers className="h-4 w-4 text-brand-teal" />Delområden</h2>
      <Button size="sm" variant="outline" onClick={() => setRedigerar({ namn: "", ansvarig_user_id: null })}><Plus className="mr-1.5 h-4 w-4" />Nytt delområde</Button>
    </div>
    {val.length > 0 && <ul className="mt-3 divide-y divide-border">
      {val.map((d) => <li key={d.id} className="flex items-center gap-3 py-3">
        <div className="min-w-0 flex-1"><p className="font-semibold">{d.namn}</p><p className="text-sm text-muted-foreground">{team.data?.find((t) => t.user_id === d.ansvarig_user_id)?.namn ?? "Ingen målansvarig utsedd"}</p></div>
        <Button variant="ghost" size="icon" aria-label={`Ändra ${d.namn}`} title="Ändra delområde" onClick={() => setRedigerar(d)}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" aria-label={`Ta bort delområde ${d.namn}`} title="Ta bort delområde" onClick={() => setBort(d)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
      </li>)}
    </ul>}
    <Dialog open={!!redigerar} onOpenChange={(open) => !open && setRedigerar(null)}><DialogContent>
      <DialogHeader><DialogTitle>{redigerar?.id ? "Ändra delområde" : "Nytt delområde"}</DialogTitle></DialogHeader>
      <div className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="delomrade-namn">Namn</Label><Input id="delomrade-namn" value={redigerar?.namn ?? ""} onChange={(e) => setRedigerar((d) => ({ ...d, namn: e.target.value }))} /></div>
        <div className="space-y-1.5"><Label>Målansvarig</Label><Select value={redigerar?.ansvarig_user_id || "ingen"} onValueChange={(id) => setRedigerar((d) => ({ ...d, ansvarig_user_id: id === "ingen" ? null : id }))}>
          <SelectTrigger aria-label="Målansvarig"><SelectValue /></SelectTrigger><SelectContent>
            <SelectItem value="ingen">Ingen utsedd</SelectItem>
            {(team.data ?? []).filter((t) => t.roll !== "lasare").map((t) => <SelectItem key={t.user_id} value={t.user_id}>{t.namn ?? t.epost ?? "Namnlös"}</SelectItem>)}
          </SelectContent></Select></div>
      </div>
      <DialogFooter><Button variant="outline" onClick={() => setRedigerar(null)}>Avbryt</Button><Button disabled={busy || !redigerar?.namn?.trim()} onClick={spara}>{busy ? "Sparar…" : "Spara delområde"}</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={!!bort} onOpenChange={(open) => !open && setBort(null)}><DialogContent>
      <DialogHeader><DialogTitle>Ta bort {bort?.namn}?</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">Delområdet kan bara tas bort om det saknar mål och målverkstäder.</p>
      <DialogFooter><Button variant="outline" onClick={() => setBort(null)}>Avbryt</Button><Button variant="destructive" disabled={busy} onClick={taBort}>Ta bort delområde</Button></DialogFooter>
    </DialogContent></Dialog>
    </section>
  </details>;
}