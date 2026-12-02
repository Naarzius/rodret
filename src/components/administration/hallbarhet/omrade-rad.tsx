import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type OmradeAdminRad = {
  id: string; spar: "klimat" | "social"; namn: string; malbild: string | null;
  mal_2045: string | null; beskrivning: string | null; aktiv: boolean; sortering: number;
};
export type OmradeUtkast = Omit<OmradeAdminRad, "id">;

export function OmradeRad({
  omrade, onSpara, onTaBort,
}: { omrade: OmradeAdminRad; onSpara: (id: string, v: OmradeUtkast) => Promise<void>; onTaBort: (id: string) => void }) {
  const [v, setV] = useState<OmradeUtkast>(omrade);
  const [sparar, setSparar] = useState(false);
  const andrad = (Object.keys(v) as (keyof OmradeUtkast)[]).some((k) => (v[k] ?? "") !== (omrade[k] ?? ""));
  const set = <K extends keyof OmradeUtkast>(k: K, x: OmradeUtkast[K]) => setV((p) => ({ ...p, [k]: x }));

  return (
    <tr className="border-b border-border/60 align-top">
      <td className="p-1.5">
        <Select value={v.spar} onValueChange={(x) => set("spar", x as OmradeUtkast["spar"])}>
          <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="klimat">Klimat</SelectItem>
            <SelectItem value="social">Socialt</SelectItem>
          </SelectContent>
        </Select>
      </td>
      <td className="p-1.5"><Input className="h-8 w-56 text-xs" value={v.namn} onChange={(e) => set("namn", e.target.value)} /></td>
      <td className="p-1.5"><Input className="h-8 w-72 text-xs" placeholder="Målbild" value={v.malbild ?? ""} onChange={(e) => set("malbild", e.target.value || null)} /></td>
      <td className="p-1.5"><Input className="h-8 w-56 text-xs" placeholder="Mål 2045" value={v.mal_2045 ?? ""} onChange={(e) => set("mal_2045", e.target.value || null)} /></td>
      <td className="p-1.5"><Input className="h-8 w-16 text-xs" type="number" value={v.sortering} onChange={(e) => set("sortering", Number(e.target.value))} /></td>
      <td className="p-1.5 pt-3"><Switch checked={v.aktiv} onCheckedChange={(x) => set("aktiv", x)} aria-label="Aktivt" /></td>
      <td className="whitespace-nowrap p-1.5">
        <Button size="sm" className="h-8" disabled={!andrad || sparar || !v.namn.trim()}
          onClick={async () => { setSparar(true); await onSpara(omrade.id, v); setSparar(false); }}>
          {sparar ? "Sparar…" : "Spara"}
        </Button>
        <Button size="icon" variant="ghost" className="ml-1 h-8 w-8" aria-label="Ta bort område" onClick={() => onTaBort(omrade.id)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
}
