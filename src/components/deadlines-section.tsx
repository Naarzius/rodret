import { useValtAr } from "@/lib/verksamhetsar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Calendar, Plus, Trash2, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import {
  fetchDeadlines,
  DEADLINE_ETIKETTER,
  DEADLINE_ORDNING,
  dagarKvarTill,
  etikettFor,
  type DeadlineTyp,
  type PeriodDeadline,
} from "@/lib/deadlines";

const NU = new Date().getFullYear();

export function DeadlinesSection() {
  const qc = useQueryClient();
  const [ar, setAr] = useValtAr();

  const deadlines = useQuery({
    queryKey: ["period_deadline", ar],
    queryFn: () => fetchDeadlines(ar),
  });

  const rader = deadlines.data ?? [];
  const finnsTyper = new Set(rader.map((d) => d.typ));
  const saknasTyper = DEADLINE_ORDNING.filter((t) => !finnsTyper.has(t));

  return (
    <Card className="border-border/70">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand-red" />
            <CardTitle className="text-lg">Deadlines</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground">År:</Label>
            <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
              <SelectTrigger className="w-28 h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[NU - 1, NU, NU + 1].map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <NyDeadlineDialog
              ar={ar}
              saknasTyper={saknasTyper}
              onDone={() => qc.invalidateQueries({ queryKey: ["period_deadline"] })}
            />
          </div>
        </div>
        <p className="font-serif text-sm text-muted-foreground">
          Sätt datum för när budget, prognoser, bokslut och internkontroll ska vara klara.
          Cheferna ser nedräkning på Hem och får automatiska påminnelser 14, 7 och 1 dag innan samt vid försening.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {rader.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Inga deadlines satta för {ar} än. Klicka "Lägg till" för att komma igång.
          </p>
        )}
        {rader.map((d) => (
          <DeadlineRad key={d.id} d={d} onChanged={() => qc.invalidateQueries({ queryKey: ["period_deadline"] })} />
        ))}
        {saknasTyper.length > 0 && (
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
            <p className="mb-2 flex items-center gap-2 font-sans text-xs font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Saknar deadline för {ar}
            </p>
            <div className="flex flex-wrap gap-2">
              {saknasTyper.map((t) => (
                <Badge key={t} variant="outline" className="text-xs">{DEADLINE_ETIKETTER[t]}</Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


function DeadlineRad({ d, onChanged }: { d: PeriodDeadline; onChanged: () => void }) {
  const [deadline, setDeadline] = useState(d.deadline);
  const [beskrivning, setBeskrivning] = useState(d.beskrivning ?? "");
  const [oppnar, setOppnar] = useState<string>((d as { oppnar?: string | null }).oppnar ?? "");
  const [busy, setBusy] = useState(false);
  const dagar = dagarKvarTill(d.deadline);
  const dirty = deadline !== d.deadline || oppnar !== ((d as { oppnar?: string | null }).oppnar ?? "") || (beskrivning || "") !== (d.beskrivning || "");

  const spara = async () => {
    if (!deadline) return taBort();
    setBusy(true);
    const { error } = await supabase
      .from("period_deadline")
      .update({ deadline, beskrivning: beskrivning || null, oppnar: oppnar || null })
      .eq("id", d.id);
    setBusy(false);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Deadline uppdaterad");
    onChanged();
  };

  const taBort = async () => {
    if (!confirm(`Ta bort deadline för "${etikettFor(d)}"?`)) return;
    const { data, error } = await supabase.from("period_deadline").delete().eq("id", d.id).select("id");
    if (error) return toast.error("Kunde inte ta bort", { description: error.message });
    if (!data?.length)
      return toast.error("Kunde inte ta bort", {
        description: "Du saknar behörighet att ta bort deadlines med det konto du använder just nu.",
      });
    toast.success("Deadline borttagen");
    onChanged();
  };

  const statusBadge = () => {
    if (dagar < 0) return <Badge className="bg-brand-red text-white gap-1"><AlertTriangle className="h-3 w-3" /> Försenad ({Math.abs(dagar)} d)</Badge>;
    if (dagar === 0) return <Badge className="bg-brand-red text-white gap-1"><Clock className="h-3 w-3" /> Idag</Badge>;
    if (dagar <= 7) return <Badge className="bg-amber-500 text-white gap-1"><Clock className="h-3 w-3" /> {dagar} d kvar</Badge>;
    return <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" /> {dagar} d kvar</Badge>;
  };

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-sans font-bold">
            {etikettFor(d)}
          </div>
          <div className="text-xs text-muted-foreground">
            År {d.ar}
            {d.typ !== "intern_kontroll" && " · stänger automatiskt 14 dagar efter deadline. Utan öppningsdatum öppnar perioden 45 dagar före deadline."}
          </div>
        </div>
        {statusBadge()}
      </div>
      <div className="grid gap-3 md:grid-cols-[170px,170px,1fr,auto]">
        {d.typ !== "intern_kontroll" && (
          <div>
            <Label className="text-xs">Öppnar för rapportering</Label>
            <Input type="date" value={oppnar} onChange={(e) => setOppnar(e.target.value)} />
          </div>
        )}
        <div>
          <Label className="text-xs">Deadline</Label>
          <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Beskrivning (visas i påminnelsen)</Label>
          <Input value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} placeholder="Ex: Skicka in T2-uppföljning på alla mål" />
        </div>
        <div className="flex items-end gap-2">
          <Button size="sm" onClick={spara} disabled={busy || !dirty}>
            {busy ? "Sparar…" : "Spara"}
          </Button>
          <Button size="sm" variant="ghost" onClick={taBort}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function NyDeadlineDialog({
  ar, saknasTyper, onDone,
}: { ar: number; saknasTyper: DeadlineTyp[]; onDone: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [typ, setTyp] = useState<DeadlineTyp | "">("");
  const [deadline, setDeadline] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [busy, setBusy] = useState(false);

  const skapa = async () => {
    if (!typ || !deadline) {
      toast.error("Välj typ och datum");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("period_deadline").insert({
      typ, ar, deadline, beskrivning: beskrivning || null, skapad_av: user?.id ?? null,
    });
    setBusy(false);
    if (error) return toast.error("Kunde inte skapa", { description: error.message });
    toast.success("Deadline tillagd");
    setTyp(""); setDeadline(""); setBeskrivning("");
    setOpen(false);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={saknasTyper.length === 0}>
          <Plus className="mr-1.5 h-4 w-4" /> Lägg till deadline
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ny deadline för {ar}</DialogTitle>
          <DialogDescription>
            Cheferna ser nedräkning direkt på Hem-sidan och får påminnelser 14, 7 och 1 dag innan
            samt på deadline-dagen. Efter deadline går det ut en försenings-notis.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Typ</Label>
            <Select value={typ} onValueChange={(v) => setTyp(v as DeadlineTyp)}>
              <SelectTrigger><SelectValue placeholder="Välj period…" /></SelectTrigger>
              <SelectContent>
                {saknasTyper.map((t) => (
                  <SelectItem key={t} value={t}>{DEADLINE_ETIKETTER[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Datum</Label>
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning (valfri)</Label>
            <Input value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)}
              placeholder="Ex: Skicka in T2-uppföljning på alla mål" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
          <Button onClick={skapa} disabled={busy}>
            {busy ? "Sparar…" : "Lägg till"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
