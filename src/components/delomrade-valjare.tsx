import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDelomraden } from "@/lib/delomraden";
import { usePermissions } from "@/hooks/use-permissions";

export function DelomradeValjare({ enhetId, value, onChange }: {
  enhetId: string; value: string; onChange: (id: string) => void;
}) {
  const omraden = useDelomraden();
  const perm = usePermissions();
  const helaEnheten = perm.kanRedigeraMal(enhetId);
  const val = (omraden.data ?? []).filter((d) => d.enhet_id === enhetId && (helaEnheten || d.ansvarig_user_id === perm.userId));
  useEffect(() => {
    if (omraden.isLoading || perm.loading) return;
    if (value && val.some((d) => d.id === value)) return;
    const nytt = helaEnheten ? "" : val[0]?.id ?? "";
    if (nytt !== value) onChange(nytt);
  }, [enhetId, value, omraden.data, omraden.isLoading, perm.loading, helaEnheten, perm.userId]);
  if (!enhetId || (val.length === 0 && !value)) return null;
  return <div className="min-w-0 space-y-1.5">
    <Label>Delområde</Label>
    <Select value={value || "hela"} onValueChange={(id) => onChange(id === "hela" ? "" : id)}>
      <SelectTrigger aria-label="Delområde"><SelectValue /></SelectTrigger>
      <SelectContent>
        {helaEnheten && <SelectItem value="hela">Övriga mål / hela enheten</SelectItem>}
        {val.map((d) => <SelectItem key={d.id} value={d.id}>{d.namn}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>;
}