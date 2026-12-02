import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { allaKpiQuery, hallbarhetQuery, type HallbarhetsKpi, type HallbarhetsOmrade } from "@/lib/hallbarhet";
import { DATAKALLA_ETIKETT, MOGNAD_FARG, MOGNAD_ORDNING, NIVA_ETIKETT } from "@/lib/hallbarhet-etiketter";
import { MognadSiffror } from "@/components/hallbarhet/mognad-siffror";
import { KpiDialog, type KpiUtkast } from "./kpi-dialog";

type Redigerar = (KpiUtkast & { id?: string }) | null;

export function KpiAdmin() {
  const qc = useQueryClient();
  const omr = useQuery(hallbarhetQuery);
  const kpi = useQuery(allaKpiQuery);
  const [redigerar, setRedigerar] = useState<Redigerar>(null);
  const [taBort, setTaBort] = useState<string | null>(null);
  const uppdatera = () => {
    qc.invalidateQueries({ queryKey: allaKpiQuery.queryKey });
    qc.invalidateQueries({ queryKey: ["hallbarhets-kpi"] });
  };
  const omraden = [...(omr.data ?? [])].sort((a, b) => (a.spar === b.spar ? a.sortering - b.sortering : a.spar === "klimat" ? -1 : 1));
  const alla = kpi.data ?? [];

  const spara = async (v: KpiUtkast, id?: string) => {
    const rad = { ...v, text: v.text.trim() };
    const { error } = id
      ? await supabase.from("hallbarhets_kpi").update(rad).eq("id", id)
      : await supabase.from("hallbarhets_kpi").insert({ ...rad, sortering: alla.length + 1 });
    if (error) return void toast.error("Det gick inte att spara måttet.");
    toast.success("Måttet är sparat.");
    setRedigerar(null);
    uppdatera();
  };
  const bekraftaBort = async () => {
    if (!taBort) return;
    const { error } = await supabase.from("hallbarhets_kpi").delete().eq("id", taBort);
    setTaBort(null);
    setRedigerar(null);
    if (error) return void toast.error("Det gick inte att ta bort måttet.");
    toast.success("Måttet är borttaget.");
    uppdatera();
  };
  const nytt = (omradeId: string): Redigerar => ({
    omrade_id: omradeId, niva: "enhet", text: "", mognad: "maste_byggas", datakalla: "saknas",
    kalla_detalj: null, frekvens: null, agare: null, utgangsvarde: null, utgangsvarde_datum: null, benchmark: null, kommentar: null,
  });

  return (
    <div className="space-y-5">
      <MognadSiffror kpi={alla} />
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {omraden.map((o) => (
          <OmradeRad key={o.id} omrade={o} kpi={alla.filter((k) => k.omrade_id === o.id)}
            onRedigera={(k) => setRedigerar(k)} onNytt={() => setRedigerar(nytt(o.id))} />
        ))}
      </div>
      <KpiDialog kpi={redigerar} omraden={omraden} onStang={() => setRedigerar(null)} onSpara={spara} onTaBort={setTaBort} />
      <AlertDialog open={!!taBort} onOpenChange={(o) => !o && setTaBort(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ta bort måttet?</AlertDialogTitle>
            <AlertDialogDescription>
              Måttet försvinner från förslagen och uppföljningen. Nyckeltal som redan lagts på mål påverkas inte.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction onClick={bekraftaBort}>Ta bort</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OmradeRad({ omrade, kpi, onRedigera, onNytt }: {
  omrade: HallbarhetsOmrade; kpi: HallbarhetsKpi[]; onRedigera: (k: HallbarhetsKpi) => void; onNytt: () => void;
}) {
  const [oppen, setOppen] = useState(false);
  const finns = kpi.filter((k) => k.mognad === "mats_idag").length;
  const nivaOrdning = { ledning: 0, enhet: 1, stod: 2 } as const;
  const sorterade = [...kpi].sort((a, b) => nivaOrdning[a.niva] - nivaOrdning[b.niva] || a.sortering - b.sortering);
  return (
    <div>
      <button type="button" onClick={() => setOppen((v) => !v)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30">
        <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (oppen ? "" : "-rotate-90")} />
        <span className="flex-1 font-sans font-bold">{omrade.namn}</span>
        <span className="text-xs text-muted-foreground">{finns} av {kpi.length} mått finns</span>
        <span className="flex h-2 w-24 overflow-hidden rounded-full bg-muted">
          {kpi.length > 0 && MOGNAD_ORDNING.map((m) => {
            const n = kpi.filter((k) => k.mognad === m).length;
            return n ? <span key={m} className={MOGNAD_FARG[m].fyll} style={{ width: `${(n / kpi.length) * 100}%` }} /> : null;
          })}
        </span>
      </button>
      {oppen && (
        <div className="space-y-2 px-4 pb-4 pl-11">
          <Button size="sm" variant="outline" onClick={onNytt}><Plus className="mr-1 h-4 w-4" /> Lägg till mått</Button>
          {sorterade.length === 0 && <p className="text-sm text-muted-foreground">Inga mått ännu.</p>}
          <ul className="divide-y divide-border/60">
            {sorterade.map((k) => {
              const kalla = k.datakalla && k.datakalla !== "saknas" ? DATAKALLA_ETIKETT[k.datakalla] : null;
              const info = [kalla, k.agare].filter(Boolean).join(" · ");
              return (
                <li key={k.id} className="flex items-start gap-3 py-2">
                  <span className="mt-0.5 shrink-0 rounded-full border border-border px-2 py-0.5 font-sans text-[10px] font-semibold text-muted-foreground">
                    {NIVA_ETIKETT[k.niva]}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm">
                      <span className={"mr-2 inline-block h-2 w-2 rounded-full " + MOGNAD_FARG[k.mognad].fyll} />
                      {k.text}
                    </p>
                    {info && <p className="text-xs text-muted-foreground">{info}</p>}
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Ändra måttet" onClick={() => onRedigera(k)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
