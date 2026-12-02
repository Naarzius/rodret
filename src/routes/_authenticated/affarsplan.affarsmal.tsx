import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute } from "@tanstack/react-router";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchAffarsplansmal, fetchVerksamhetsmal, fetchMalomraden,
  type Affarsplansmal,
} from "@/lib/data";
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
import { Plus, Pencil, Trash2, Target } from "lucide-react";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/affarsplan/affarsmal")({
  component: AffarsmalPage,
});

function AffarsmalPage() {
  const qc = useQueryClient();
  const [ar, setAr] = useAffarsplanAr(2026);
  const omraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const mal = useQuery({ queryKey: ["mal", ar], queryFn: () => fetchVerksamhetsmal(ar) });

  const refresh = () => qc.invalidateQueries({ queryKey: ["affars"] });

  const grupperat = useMemo(() => {
    const omr = omraden.data ?? [];
    const alla = affars.data ?? [];
    const map = new Map<string | null, Affarsplansmal[]>();
    for (const o of omr) map.set(o.id, []);
    map.set(null, []);
    for (const a of alla) {
      const key = a.malomrade_id ?? null;
      const arr = map.get(key) ?? [];
      arr.push(a);
      map.set(key, arr);
    }
    return map;
  }, [omraden.data, affars.data]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          Affärsmålen är de övergripande målen som ledningen satt. Verksamhetsmål kopplas till dessa.
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
            <SelectTrigger className="w-[100px] bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <ArSelectItems />
            </SelectContent>
          </Select>
          <NyDialog ar={ar} omraden={omraden.data ?? []} onDone={refresh} />
        </div>
      </div>

      <div className="space-y-6">
        {(omraden.data ?? []).map((o) => {
          const lista = grupperat.get(o.id) ?? [];
          return (
            <section key={o.id}>
              <div className="mb-3 flex items-center gap-3 border-b border-border pb-2">
                <div
                  className="h-6 w-6 rounded-md"
                  style={{ background: o.farg ?? "#94a3b8" }}
                />
                <h3 className="font-sans text-sm font-bold uppercase tracking-wide">
                  {o.titel}
                  <span className="ml-2 text-xs font-medium normal-case text-muted-foreground">
                    {lista.length} {lista.length === 1 ? "affärsmål" : "affärsmål"}
                  </span>
                </h3>
              </div>
              {lista.length === 0 ? (
                <p className="text-sm italic text-muted-foreground">Inga affärsmål under detta målområde ännu.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {lista.map((ap) => (
                    <AffarsmalKort
                      key={ap.id}
                      ap={ap}
                      antalMal={(mal.data ?? []).filter((m) => m.affarsplansmal_id === ap.id).length}
                      omraden={omraden.data ?? []}
                      onDone={refresh}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {(grupperat.get(null)?.length ?? 0) > 0 && (
          <section>
            <div className="mb-3 flex items-center gap-3 border-b border-border pb-2">
              <div className="h-6 w-6 rounded-md bg-muted" />
              <h3 className="font-sans text-sm font-bold uppercase tracking-wide">
                Utan målområde
                <span className="ml-2 text-xs font-medium normal-case text-muted-foreground">
                  {grupperat.get(null)?.length} affärsmål
                </span>
              </h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {(grupperat.get(null) ?? []).map((ap) => (
                <AffarsmalKort
                  key={ap.id}
                  ap={ap}
                  antalMal={(mal.data ?? []).filter((m) => m.affarsplansmal_id === ap.id).length}
                  omraden={omraden.data ?? []}
                  onDone={refresh}
                />
              ))}
            </div>
          </section>
        )}

        {(omraden.data ?? []).length === 0 && (affars.data ?? []).length === 0 && (
          <div className="rounded-md border border-dashed border-border p-10 text-center">
            <Target className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Skapa målområden först under fliken <b>Målområden</b>, koppla sedan affärsmål till dem här.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function AffarsmalKort({
  ap, antalMal, omraden, onDone,
}: {
  ap: Affarsplansmal;
  antalMal: number;
  omraden: { id: string; titel: string }[];
  onDone: () => void;
}) {
  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <CardTitle className="pr-2 text-lg leading-snug">{ap.titel}</CardTitle>
        <div className="flex shrink-0 gap-1">
          <EditDialog ap={ap} omraden={omraden} onDone={onDone} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Ta bort affärsmål?</AlertDialogTitle>
                <AlertDialogDescription>
                  Kopplade verksamhetsmål förlorar sin koppling men behålls.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Avbryt</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-brand-red hover:bg-brand-red/90"
                  onClick={async () => {
                    const { error } = await supabase.from("affarsplansmal").delete().eq("id", ap.id);
                    if (error) return toast.error(error.message);
                    toast.success("Borttaget");
                    onDone();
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
        {ap.beskrivning && (
          <p className="font-serif text-sm text-muted-foreground">{rikTextTillPlain(ap.beskrivning)}</p>
        )}
        <div className="mt-3 text-xs text-muted-foreground">
          {antalMal} kopplade verksamhetsmål
        </div>
      </CardContent>
    </Card>
  );
}

function NyDialog({
  ar, omraden, onDone,
}: {
  ar: number;
  omraden: { id: string; titel: string }[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [omradeId, setOmradeId] = useState<string>("__ingen");

  const save = async () => {
    if (!titel.trim()) {
      toast.error("Titel krävs");
      return;
    }
    const { error } = await supabase.from("affarsplansmal").insert({
      titel: titel.trim(),
      beskrivning: beskrivning.trim() || null,
      ar,
      malomrade_id: omradeId === "__ingen" ? null : omradeId,
    });
    if (error) return toast.error(error.message);
    toast.success("Skapat");
    setOpen(false);
    setTitel(""); setBeskrivning(""); setOmradeId("__ingen");
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-1.5 h-4 w-4" /> Nytt affärsmål</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nytt affärsmål ({ar})</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Målområde</Label>
            <Select value={omradeId} onValueChange={setOmradeId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__ingen">— Inget målområde —</SelectItem>
                {omraden.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.titel}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Titel</Label>
            <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={3} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
        </div>
        <DialogFooter><Button onClick={save}>Spara</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({
  ap, omraden, onDone,
}: {
  ap: Affarsplansmal;
  omraden: { id: string; titel: string }[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [titel, setTitel] = useState(ap.titel);
  const [beskrivning, setBeskrivning] = useState(ap.beskrivning ?? "");
  const [omradeId, setOmradeId] = useState<string>(ap.malomrade_id ?? "__ingen");

  const save = async () => {
    if (!titel.trim()) {
      toast.error("Titel krävs");
      return;
    }
    const { error } = await supabase
      .from("affarsplansmal")
      .update({
        titel: titel.trim(),
        beskrivning: beskrivning.trim() || null,
        malomrade_id: omradeId === "__ingen" ? null : omradeId,
      })
      .eq("id", ap.id);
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
        <DialogHeader><DialogTitle>Redigera affärsmål</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Målområde</Label>
            <Select value={omradeId} onValueChange={setOmradeId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__ingen">— Inget målområde —</SelectItem>
                {omraden.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.titel}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Titel</Label>
            <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText rows={3} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
          </div>
        </div>
        <DialogFooter><Button onClick={save}>Spara</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
