import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { KpiVarden } from "./kpi-varden";
import type { HallbarhetsKpi, HallbarhetsOmrade } from "@/lib/hallbarhet";
import { DATAKALLA_ETIKETT, MOGNAD_ETIKETT, NIVA_ETIKETT } from "@/lib/hallbarhet-etiketter";

export type KpiUtkast = Omit<HallbarhetsKpi, "id" | "sortering">;

const TEXTFALT: [keyof KpiUtkast, string][] = [
  ["kalla_detalj", "Var kommer siffran ifrån?"], ["frekvens", "Hur ofta"], ["agare", "Ägare"],
  ["utgangsvarde", "Utgångsvärde"], ["benchmark", "Snitt i branschen"], ["kommentar", "Kommentar"],
];

export function KpiDialog({
  kpi, omraden, onStang, onSpara, onTaBort,
}: {
  kpi: KpiUtkast & { id?: string } | null; omraden: HallbarhetsOmrade[];
  onStang: () => void; onSpara: (v: KpiUtkast, id?: string) => Promise<void>; onTaBort: (id: string) => void;
}) {
  const [v, setV] = useState<KpiUtkast | null>(kpi);
  const [sparar, setSparar] = useState(false);
  useEffect(() => setV(kpi), [kpi]);
  if (!v) return null;
  const set = <K extends keyof KpiUtkast>(k: K, x: KpiUtkast[K]) => setV((p) => (p ? { ...p, [k]: x } : p));

  return (
    <Dialog open={!!kpi} onOpenChange={(o) => !o && onStang()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{kpi?.id ? "Ändra mått" : "Nytt mått"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Falt etikett="Måttet"><Input value={v.text} onChange={(e) => set("text", e.target.value)} /></Falt>
          <div className="grid gap-3 sm:grid-cols-2">
            <Falt etikett="Område"><Val value={v.omrade_id} onChange={(x) => set("omrade_id", x)} val={omraden.map((o) => [o.id, o.namn])} /></Falt>
            <Falt etikett="Nivå"><Val value={v.niva} onChange={(x) => set("niva", x as KpiUtkast["niva"])} val={Object.entries(NIVA_ETIKETT)} /></Falt>
            <Falt etikett="Finns måttet?"><Val value={v.mognad} onChange={(x) => set("mognad", x as KpiUtkast["mognad"])} val={Object.entries(MOGNAD_ETIKETT)} /></Falt>
            <Falt etikett="Källa"><Val value={v.datakalla ?? "saknas"} onChange={(x) => set("datakalla", x as KpiUtkast["datakalla"])} val={Object.entries(DATAKALLA_ETIKETT)} /></Falt>
          </div>
          {TEXTFALT.map(([f, l]) => (
            <Falt key={f} etikett={l}>
              <Input value={(v[f] as string | null) ?? ""} onChange={(e) => set(f, (e.target.value || null) as never)} />
            </Falt>
          ))}
          <Falt etikett="Datum för utgångsvärdet">
            <Input type="date" value={v.utgangsvarde_datum ?? ""} onChange={(e) => set("utgangsvarde_datum", e.target.value || null)} />
          </Falt>
        </div>
        {kpi?.id && <KpiVarden kpiId={kpi.id} enhet={null} />}
        <DialogFooter className="gap-2 sm:justify-between">
          {kpi?.id ? (
            <Button variant="ghost" onClick={() => onTaBort(kpi.id!)}><Trash2 className="mr-1 h-4 w-4" /> Ta bort</Button>
          ) : <span />}
          <Button disabled={sparar || !v.text.trim()}
            onClick={async () => { setSparar(true); await onSpara(v, kpi?.id); setSparar(false); }}>
            {sparar ? "Sparar…" : "Spara"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Falt({ etikett, children }: { etikett: string; children: React.ReactNode }) {
  return <div className="space-y-1"><Label className="text-xs">{etikett}</Label>{children}</div>;
}

function Val({ value, onChange, val }: { value: string; onChange: (v: string) => void; val: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent>{val.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
    </Select>
  );
}
