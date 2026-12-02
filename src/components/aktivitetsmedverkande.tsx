import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { fetchProfiler } from "@/lib/data";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function Aktivitetsmedverkande({ value = [], huvudansvarig, onChange, helaTeamet = false, onHelaTeametChange }: {
  value?: string[];
  huvudansvarig?: string | null;
  onChange: (ids: string[]) => void;
  helaTeamet?: boolean;
  onHelaTeametChange?: (helaTeamet: boolean) => void;
}) {
  const [sok, setSok] = useState("");
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const valda = medverkandeIds(value, huvudansvarig);
  return (
    <div className="space-y-1">
      <Label className="text-xs font-semibold">Medverkande (valfritt)</Label>
      {onHelaTeametChange && (
        <label className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-card p-2 text-sm">
          <Checkbox className="mt-0.5" checked={helaTeamet} onCheckedChange={(c) => onHelaTeametChange(c === true)} />
          <span>
            <span className="font-medium">Hela teamet medverkar</span>
            <span className="block text-xs text-muted-foreground">Alla i enhetens team (utom de som bara kan läsa) får en notis och ser uppgiften. Listan följer teamet när någon börjar eller slutar.</span>
          </span>
        </label>
      )}
      {!helaTeamet && <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start font-normal">
            <Users className="mr-2 h-4 w-4 shrink-0" />
            {valda.length ? `${valda.length} medverkande valda` : "Välj medverkande…"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-2">
          <Input value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Sök medverkande…" />
          <div className="mt-2 max-h-60 overflow-y-auto">
            {profiler.isPending && <p className="p-2 text-sm text-muted-foreground">Laddar personer…</p>}
            {profiler.isError && <p className="p-2 text-sm text-destructive">Personerna kunde inte hämtas.</p>}
            {(profiler.data ?? []).filter((p) => p.id !== huvudansvarig && `${p.namn} ${p.epost}`.toLowerCase().includes(sok.toLowerCase())).map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded p-2 text-sm hover:bg-accent">
                <Checkbox checked={valda.includes(p.id)} onCheckedChange={(checked) => onChange(checked === true ? medverkandeIds([...valda, p.id], huvudansvarig) : valda.filter((id) => id !== p.id))} />
                <span className="min-w-0 break-words">{p.namn || p.epost}</span>
              </label>
            ))}
          </div>
        </PopoverContent>
      </Popover>}
      {helaTeamet ? (valda.length > 0 && <MedverkandeLista ids={valda} />) : <MedverkandeLista ids={valda} />}
    </div>
  );
}

export function MedverkandeLista({ ids = [] }: { ids?: string[] }) {
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  if (!ids.length) return null;
  return <p className="break-words text-xs text-muted-foreground">Medverkande: {ids.map((id) => {
    const p = profiler.data?.find((person) => person.id === id);
    return p?.namn || p?.epost || "Person";
  }).join(", ")}</p>;
}