import { Stycken } from "@/components/stycken";
import { createFileRoute } from "@tanstack/react-router";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchMalomraden, fetchAffarsplansmal, type Malomrade } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Compass } from "lucide-react";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/affarsplan/malomraden")({
  component: MalomradenPage,
});

const FARG_PRESETS = [
  "#CF0035", "#0EA5E9", "#10B981", "#F59E0B",
  "#8B5CF6", "#EC4899", "#14B8A6", "#64748B",
];

function MalomradenPage() {
  const qc = useQueryClient();
  const [ar, setAr] = useAffarsplanAr(2026);
  const omraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });

  const refresh = () => qc.invalidateQueries({ queryKey: ["malomrade"] });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          Målområdena är den övergripande strukturen i affärsplanen. Affärsmål grupperas under målområden.
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="w-[100px] bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>
          <NyDialog ar={ar} onDone={refresh} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(omraden.data ?? []).map((o) => {
          const antal = (affars.data ?? []).filter((a) => a.malomrade_id === o.id).length;
          return (
            <Card key={o.id} className="border-border/70">
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className="mt-1 h-8 w-8 shrink-0 rounded-md"
                    style={{ background: o.farg ?? "#94a3b8" }}
                  />
                  <CardTitle className="pr-2 text-lg leading-snug">{o.titel}</CardTitle>
                </div>
                <div className="flex shrink-0 gap-1">
                  <EditDialog omrade={o} onDone={refresh} />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Ta bort målområde?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {antal > 0
                            ? `Detta målområde har ${antal} kopplade affärsmål. De förlorar sin koppling men behålls.`
                            : "Målområdet kommer att tas bort."}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Avbryt</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-brand-red hover:bg-brand-red/90"
                          onClick={async () => {
                            const { error } = await supabase.from("malomrade").delete().eq("id", o.id);
                            if (error) return toast.error(error.message);
                            toast.success("Borttaget");
                            refresh();
                          }}
                        >
                          Ta bort
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              <CardContent>
                {o.beskrivning && (
                  <Stycken className="font-serif text-sm text-muted-foreground" text={o.beskrivning} />
                )}
                <div className="mt-3 text-xs text-muted-foreground">
                  {antal} kopplade affärsmål
                </div>
              </CardContent>
            </Card>
          );
        })}
        {omraden.data?.length === 0 && (
          <div className="col-span-full rounded-md border border-dashed border-border p-10 text-center">
            <Compass className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Inga målområden för {ar} ännu. Skapa det första för att komma igång.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function NyDialog({ ar, onDone }: { ar: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [farg, setFarg] = useState(FARG_PRESETS[0]);

  const save = async () => {
    if (!titel.trim()) {
      toast.error("Titel krävs");
      return;
    }
    const { error } = await supabase.from("malomrade").insert({
      titel: titel.trim(),
      beskrivning: beskrivning.trim() || null,
      farg,
      ar,
    });
    if (error) return toast.error(error.message);
    toast.success("Målområde skapat");
    setOpen(false);
    setTitel(""); setBeskrivning(""); setFarg(FARG_PRESETS[0]);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-1.5 h-4 w-4" /> Nytt målområde</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nytt målområde ({ar})</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Titel</Label>
            <Input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="t.ex. Kvalitet" />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={3} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
          <FargValjare value={farg} onChange={setFarg} />
        </div>
        <DialogFooter><Button onClick={save}>Spara</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({ omrade, onDone }: { omrade: Malomrade; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [titel, setTitel] = useState(omrade.titel);
  const [beskrivning, setBeskrivning] = useState(omrade.beskrivning ?? "");
  const [farg, setFarg] = useState(omrade.farg ?? FARG_PRESETS[0]);

  const save = async () => {
    if (!titel.trim()) {
      toast.error("Titel krävs");
      return;
    }
    const { error } = await supabase
      .from("malomrade")
      .update({
        titel: titel.trim(),
        beskrivning: beskrivning.trim() || null,
        farg,
      })
      .eq("id", omrade.id);
    if (error) return toast.error(error.message);
    toast.success("Sparat");
    setOpen(false);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm"><Pencil className="h-4 w-4" /></Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Redigera målområde</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Titel</Label>
            <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={3} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
          <FargValjare value={farg} onChange={setFarg} />
        </div>
        <DialogFooter><Button onClick={save}>Spara</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FargValjare({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>Färg</Label>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {FARG_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className="h-8 w-8 rounded-md border-2 transition-transform hover:scale-110"
            style={{
              background: c,
              borderColor: value === c ? "#000" : "transparent",
            }}
            aria-label={`Välj färg ${c}`}
          />
        ))}
      </div>
    </div>
  );
}
