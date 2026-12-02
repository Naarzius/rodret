import { rikTextTillPlain } from "@/lib/rik-text";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, Pencil, Plus, Trash2, MoveRight, FileText } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { fetchOrganisationsenheter, type Organisationsenhet } from "@/lib/data";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

type Lage =
  | { typ: "ny"; parentId: string | null }
  | { typ: "namn"; enhet: Organisationsenhet }
  | { typ: "flytta"; enhet: Organisationsenhet }
  | { typ: "ta-bort"; enhet: Organisationsenhet }
  | { typ: "beskrivning"; enhet: Organisationsenhet };

/** Admin: lägg till, byt namn på, flytta och ta bort organisationsenheter.
 *  baraBeskrivning: strateggruppen får bara skriva enhetsbeskrivningar. */
export function EnheterAdmin({ baraBeskrivning = false }: { baraBeskrivning?: boolean }) {
  const qc = useQueryClient();
  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const orgs = orgsQ.data ?? [];
  const sorterade = useMemo(() => sorteraHierarkiskt(orgs), [orgs]);
  const [lage, setLage] = useState<Lage | null>(null);
  const [namn, setNamn] = useState("");
  const [parent, setParent] = useState<string>("");
  const [sparar, setSparar] = useState(false);
  const [beskrivning, setBeskrivning] = useState("");
  const [hinder, setHinder] = useState<string[] | null>(null);

  const barnAv = (id: string) => orgs.filter((o) => o.parent_id === id);
  const underliggande = (id: string): string[] =>
    barnAv(id).flatMap((b) => [b.id, ...underliggande(b.id)]);
  const nivaFor = (pid: string | null) => (pid ? (orgs.find((o) => o.id === pid)?.niva ?? 0) + 1 : 1);

  const oppna = async (l: Lage) => {
    setLage(l);
    setHinder(null);
    if (l.typ === "namn") setNamn(l.enhet.namn);
    if (l.typ === "beskrivning") setBeskrivning(l.enhet.uppdrag ?? "");
    if (l.typ === "ny") { setNamn(""); setParent(l.parentId ?? ""); }
    if (l.typ === "flytta") setParent(l.enhet.parent_id ?? "");
    if (l.typ === "ta-bort") {
      const id = l.enhet.id;
      const [mal, beh] = await Promise.all([
        supabase.from("verksamhetsmal").select("id", { count: "exact", head: true }).eq("enhet_id", id),
        supabase.from("enhet_behorighet").select("id", { count: "exact", head: true }).eq("enhet_id", id),
      ]);
      const h: string[] = [];
      const b = barnAv(id).length;
      if (b) h.push(`${b} underenhet${b > 1 ? "er" : ""} ligger under den`);
      if (mal.count) h.push(`${mal.count} mål är kopplade till den`);
      if (beh.count) h.push(`${beh.count} person${beh.count > 1 ? "er" : ""} har behörighet på den`);
      setHinder(h);
    }
  };

  const klar = (text: string) => {
    toast.success(text);
    qc.invalidateQueries({ queryKey: ["organisationsenhet"] });
    setLage(null);
  };

  const spara = async () => {
    if (!lage) return;
    setSparar(true);
    try {
      if (lage.typ === "beskrivning") {
        const { error } = await supabase.rpc("satt_enhet_uppdrag", { _enhet_id: lage.enhet.id, _uppdrag: beskrivning });
        if (error) throw error;
        klar("Beskrivningen är sparad.");
      } else if (lage.typ === "ny") {
        if (!namn.trim()) return;
        const pid = parent || null;
        const { error } = await supabase.from("organisationsenhet").insert({
          namn: namn.trim(), parent_id: pid, niva: nivaFor(pid), sortering: 999,
        });
        if (error) throw error;
        klar("Enheten är tillagd.");
      } else if (lage.typ === "namn") {
        if (!namn.trim()) return;
        const { error } = await supabase.from("organisationsenhet").update({ namn: namn.trim() }).eq("id", lage.enhet.id);
        if (error) throw error;
        klar("Namnet är ändrat.");
      } else if (lage.typ === "flytta") {
        const pid = parent || null;
        const ny = nivaFor(pid);
        const diff = ny - lage.enhet.niva;
        const { error } = await supabase.from("organisationsenhet")
          .update({ parent_id: pid, niva: ny }).eq("id", lage.enhet.id);
        if (error) throw error;
        if (diff !== 0) {
          for (const uid of underliggande(lage.enhet.id)) {
            const u = orgs.find((o) => o.id === uid)!;
            await supabase.from("organisationsenhet").update({ niva: u.niva + diff }).eq("id", uid);
          }
        }
        klar("Enheten är flyttad, med allt som ligger under den.");
      } else if (lage.typ === "ta-bort") {
        const { error } = await supabase.from("organisationsenhet").delete().eq("id", lage.enhet.id);
        if (error) {
          if (error.code === "23503") {
            toast.error("Enheten kan inte tas bort eftersom det finns annat kopplat till den (till exempel uppföljningar, do-boards eller internkontroll). Flytta eller byt namn i stället.");
            return;
          }
          throw error;
        }
        klar("Enheten är borttagen.");
      }
    } catch (e) {
      toast.error("Det gick inte att spara: " + (e as Error).message);
    } finally {
      setSparar(false);
    }
  };

  const forbjudna = lage?.typ === "flytta" ? new Set([lage.enhet.id, ...underliggande(lage.enhet.id)]) : new Set<string>();

  const valjare = (
    <div className="space-y-1.5">
      <Label>Ska ligga under</Label>
      <select
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={parent}
        onChange={(e) => setParent(e.target.value)}
      >
        <option value="">— Högst upp (ingen över) —</option>
        {sorterade.filter((o) => !forbjudna.has(o.id)).map((o) => (
          <option key={o.id} value={o.id}>
            {"\u00A0".repeat(Math.max(0, o.niva - 1) * 3)}{o.namn}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <Card className="mb-6 border-border/70">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-brand-red" />
          <CardTitle className="text-lg">Enheter i organisationen</CardTitle>
        </div>
        {!baraBeskrivning && (
          <Button size="sm" onClick={() => oppna({ typ: "ny", parentId: null })}>
            <Plus className="mr-1 h-4 w-4" /> Ny enhet
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <p className="mb-3 font-serif text-sm text-muted-foreground">
          {baraBeskrivning
            ? "Skriv en kort beskrivning av vad varje enhet gör. Beskrivningen används som underlag när enkätsvar kopplas till enheten."
            : "Byt namn, flytta, beskriv eller ta bort enheter. När du flyttar en enhet följer allt under den med."}
        </p>
        <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {sorterade.map((o) => {
            const djup = Math.max(0, (o.niva ?? 1) - 1);
            return (
            <li key={o.id} className={`flex items-center gap-1 px-3 py-1.5 ${djup === 0 ? "bg-muted/40" : ""}`}>
              <span
                className="flex min-w-0 flex-1 items-center gap-2 font-sans text-sm"
                style={{ paddingLeft: `${Math.max(0, djup - 1) * 1.5}rem` }}
              >
                {djup > 0 && (
                  <span aria-hidden className="mb-2 h-3 w-3 shrink-0 rounded-bl-sm border-b-2 border-l-2 border-border" />
                )}
                <span className={`min-w-0 truncate ${djup === 0 ? "font-bold" : "font-medium"}`}>{o.namn}</span>
                {o.uppdrag && <span className="hidden min-w-0 truncate font-serif text-xs text-muted-foreground md:inline">{rikTextTillPlain(o.uppdrag)}</span>}
              </span>
              <Button variant="ghost" size="icon" className={`h-7 w-7 ${o.uppdrag ? "text-brand-red" : ""}`} title={o.uppdrag ? "Ändra beskrivning" : "Lägg till beskrivning"} onClick={() => oppna({ typ: "beskrivning", enhet: o })}><FileText className="h-3.5 w-3.5" /></Button>
              {!baraBeskrivning && <>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Lägg till underenhet" onClick={() => oppna({ typ: "ny", parentId: o.id })}><Plus className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Byt namn" onClick={() => oppna({ typ: "namn", enhet: o })}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Flytta" onClick={() => oppna({ typ: "flytta", enhet: o })}><MoveRight className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Ta bort" onClick={() => oppna({ typ: "ta-bort", enhet: o })}><Trash2 className="h-3.5 w-3.5" /></Button>
              </>}
            </li>
            );
          })}
        </ul>
      </CardContent>

      <Dialog open={!!lage} onOpenChange={(o) => !o && setLage(null)}>
        <DialogContent>
          {lage?.typ === "ny" && (
            <>
              <DialogHeader><DialogTitle>Ny enhet</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1.5"><Label>Namn</Label><Input value={namn} onChange={(e) => setNamn(e.target.value)} autoFocus /></div>
                {valjare}
              </div>
            </>
          )}
          {lage?.typ === "namn" && (
            <>
              <DialogHeader><DialogTitle>Byt namn</DialogTitle></DialogHeader>
              <div className="space-y-1.5"><Label>Namn</Label><Input value={namn} onChange={(e) => setNamn(e.target.value)} autoFocus /></div>
            </>
          )}
          {lage?.typ === "beskrivning" && (
            <>
              <DialogHeader>
                <DialogTitle>Vad gör {lage.enhet.namn}?</DialogTitle>
                <DialogDescription>Två eller tre meningar räcker. Lämna tomt för att ta bort beskrivningen.</DialogDescription>
              </DialogHeader>
              <Textarea
                value={beskrivning}
                onChange={(e) => setBeskrivning(e.target.value)}
                rows={4}
                maxLength={600}
                autoFocus
                placeholder="Till exempel: Tar emot felanmälningar och frågor från hyresgäster, ger svar och följer upp ärenden."
              />
            </>
          )}
          {lage?.typ === "flytta" && (
            <>
              <DialogHeader>
                <DialogTitle>Flytta {lage.enhet.namn}</DialogTitle>
                <DialogDescription>Mål, personer och allt under enheten följer med.</DialogDescription>
              </DialogHeader>
              {valjare}
            </>
          )}
          {lage?.typ === "ta-bort" && (
            <>
              <DialogHeader><DialogTitle>Ta bort {lage.enhet.namn}?</DialogTitle></DialogHeader>
              {hinder === null ? (
                <p className="text-sm text-muted-foreground">Kontrollerar…</p>
              ) : hinder.length ? (
                <div className="space-y-2 text-sm">
                  <p>Enheten kan inte tas bort just nu eftersom:</p>
                  <ul className="list-disc pl-5">{hinder.map((h) => <li key={h}>{h}</li>)}</ul>
                  <p className="text-muted-foreground">Flytta eller ta bort det först, eller byt namn på enheten i stället.</p>
                </div>
              ) : (
                <p className="text-sm">Enheten tas bort för gott. Det går inte att ångra.</p>
              )}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setLage(null)}>Avbryt</Button>
            {lage?.typ === "ta-bort" ? (
              <Button variant="destructive" disabled={sparar || !hinder || hinder.length > 0} onClick={spara}>Ta bort</Button>
            ) : (
              <Button disabled={sparar || (lage?.typ !== "flytta" && lage?.typ !== "beskrivning" && !namn.trim())} onClick={spara}>Spara</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
