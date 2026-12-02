import { useState } from "react";
import { tolkaTal, giltigtTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useScope } from "@/lib/scope-context";
import { formateraVarde, kpiVardenQuery, periodEtikett, VARDE_NIVA_ETIKETT, type VardeNiva } from "@/lib/hallbarhet-varden";

const tom = { niva: "bolag" as VardeNiva, enhet_id: "", ar: String(new Date().getFullYear()), varde: "", benchmark: "", kommentar: "" };

export function KpiVarden({ kpiId, enhet }: { kpiId: string; enhet: string | null }) {
  const qc = useQueryClient();
  const { orgs } = useScope();
  const varden = useQuery(kpiVardenQuery);
  const [f, setF] = useState(tom);
  const [sparar, setSparar] = useState(false);
  const lista = (varden.data ?? []).filter((v) => v.kpi_id === kpiId).reverse();
  const namn = (id: string | null) => orgs.find((o) => o.id === id)?.namn ?? "";

  const uppdatera = () => qc.invalidateQueries({ queryKey: kpiVardenQuery.queryKey });
  const spara = async () => {
    if (!giltigtTal(f.varde) || !giltigtTal(f.benchmark)) return void toast.info("Kontrollera värdet och branschsnittet", { description: TALHJALP, duration: 10000 });
    const v = tolkaTal(f.varde);
    if (v == null) return void toast.error("Skriv ett värde som ett tal.");
    if (f.niva !== "bolag" && !f.enhet_id) return void toast.error("Välj vilken enhet värdet gäller.");
    setSparar(true);
    const { error } = await supabase.from("hallbarhets_kpi_varde").upsert({
      kpi_id: kpiId, niva: f.niva, enhet_id: f.niva === "bolag" ? null : f.enhet_id, ar: Number(f.ar), period: null,
      varde: v, benchmark: tolkaTal(f.benchmark), kalla: "manuell", kommentar: f.kommentar.trim() || null,
    }, { onConflict: "kpi_id,niva,enhet_id,ar,period,grupp" });
    setSparar(false);
    if (error) return void toast.error("Det gick inte att spara värdet. Du behöver vara administratör eller controller.");
    toast.success("Värdet är sparat.");
    setF({ ...tom, niva: f.niva, enhet_id: f.enhet_id });
    uppdatera();
  };
  const taBort = async (id: string) => {
    const { error } = await supabase.from("hallbarhets_kpi_varde").delete().eq("id", id);
    if (error) return void toast.error("Det gick inte att ta bort värdet.");
    uppdatera();
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <p className="font-sans text-sm font-bold">Värden</p>
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">Inga värden registrerade ännu.</p> : (
        <ul className="divide-y divide-border/60 text-sm">
          {lista.map((v) => (
            <li key={v.id} className="flex items-center gap-2 py-1.5">
              <span className="w-12 font-semibold tabular-nums">{periodEtikett(v)}</span>
              <span className="flex-1 truncate text-muted-foreground">
                {v.niva === "bolag" ? VARDE_NIVA_ETIKETT.bolag : namn(v.enhet_id)}
                {v.kalla === "kundenkat" && " · Hämtat från kundenkäten"}
                {v.kommentar && ` · ${v.kommentar}`}
              </span>
              <span className="font-bold tabular-nums">{formateraVarde(v.varde, enhet)}</span>
              {v.kalla !== "kundenkat" ? (
                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Ta bort värdet" onClick={() => taBort(v.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : <span className="w-7" />}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
        <Select value={f.niva} onValueChange={(x) => setF({ ...f, niva: x as VardeNiva })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(VARDE_NIVA_ETIKETT).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
        </Select>
        {f.niva !== "bolag" ? (
          <Select value={f.enhet_id} onValueChange={(x) => setF({ ...f, enhet_id: x })}>
            <SelectTrigger><SelectValue placeholder="Välj enhet" /></SelectTrigger>
            <SelectContent>{[...orgs].sort((a, b) => a.namn.localeCompare(b.namn, "sv")).map((o) => <SelectItem key={o.id} value={o.id}>{o.namn}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span />}
        <Input placeholder="År" inputMode="numeric" value={f.ar} onChange={(e) => setF({ ...f, ar: e.target.value })} />
        <TalInput placeholder="Värde" value={f.varde} onChange={(e) => setF({ ...f, varde: e.target.value })} />
        <TalInput placeholder="Branschsnitt (frivilligt)" value={f.benchmark} onChange={(e) => setF({ ...f, benchmark: e.target.value })} />
        <Input placeholder="Kommentar (frivilligt)" value={f.kommentar} onChange={(e) => setF({ ...f, kommentar: e.target.value })} />
        <Button size="sm" className="col-span-2 justify-self-start" onClick={spara} disabled={sparar}>Lägg till värde</Button>
      </div>
    </div>
  );
}
