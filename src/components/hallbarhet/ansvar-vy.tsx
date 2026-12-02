import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePermissions } from "@/hooks/use-permissions";
import { enheterQuery, hallbarhetAnsvarQuery, type AnsvarMal, type AnsvarTyp, type Enhet } from "@/lib/hallbarhet-ansvar";

export function AnsvarVy() {
  const a = useQuery(hallbarhetAnsvarQuery);
  const e = useQuery(enheterQuery);
  const perm = usePermissions();
  const kan = perm.arHallbarhetsansvarig;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Vilka enheter som har huvudansvar för och är medaktörer i hållbarhetsmålen. Ansvar på en enhet gäller också alla enheter under den. Enheterna ser sitt ansvar när de skriver mål.
      </p>
      {(a.data ?? []).map((m) => (
        <MalKort key={m.id} mal={m} enheter={e.data ?? []} kan={kan} />
      ))}
    </div>
  );
}

function MalKort({ mal, enheter, kan }: { mal: AnsvarMal; enheter: Enhet[]; kan: boolean }) {
  const qc = useQueryClient();
  const [nyEnhet, setNyEnhet] = useState("");
  const [nyTyp, setNyTyp] = useState<AnsvarTyp>("medaktor");
  const namn = (id: string) => enheter.find((x) => x.id === id)?.namn ?? "Okänd enhet";
  const uppdatera = () => qc.invalidateQueries({ queryKey: hallbarhetAnsvarQuery.queryKey });

  const taBort = async (enhetId: string) => {
    const { error } = await supabase.from("hallbarhet_ansvar_enhet").delete().eq("ansvar_id", mal.id).eq("enhet_id", enhetId);
    if (error) return toast.error("Kunde inte ta bort");
    uppdatera();
  };
  const lagg = async () => {
    if (!nyEnhet) return;
    const { error } = await supabase.from("hallbarhet_ansvar_enhet").upsert({ ansvar_id: mal.id, enhet_id: nyEnhet, typ: nyTyp });
    if (error) return toast.error("Kunde inte spara");
    setNyEnhet("");
    uppdatera();
  };

  const rad = (typ: AnsvarTyp, etikett: string) => {
    const lista = mal.enheter.filter((x) => x.typ === typ);
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-28 shrink-0 font-sans text-xs font-semibold text-muted-foreground">{etikett}</span>
        {lista.length === 0 && <span className="text-xs text-muted-foreground">Ingen ännu</span>}
        {lista.map((x) => (
          <span key={x.enhet_id} className={typ === "huvud" ? "inline-flex items-center gap-1 rounded-full bg-status-green px-2.5 py-0.5 font-sans text-xs font-medium text-primary-foreground" : "inline-flex items-center gap-1 rounded-full border border-status-green/50 px-2.5 py-0.5 font-sans text-xs text-status-green"}>
            {namn(x.enhet_id)}
            {kan && (
              <button type="button" aria-label={`Ta bort ${namn(x.enhet_id)}`} onClick={() => taBort(x.enhet_id)}>
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
      </div>
    );
  };

  return (
    <Card>
      <CardContent className="space-y-2 p-4">
        <p className="font-sans text-sm font-semibold">{mal.nr}. {mal.namn}</p>
        {rad("huvud", "Huvudansvar")}
        {rad("medaktor", "Medaktörer")}
        {kan && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Select value={nyEnhet} onValueChange={setNyEnhet}>
              <SelectTrigger className="h-8 w-56 text-xs"><SelectValue placeholder="Lägg till enhet" /></SelectTrigger>
              <SelectContent>
                {enheter.filter((x) => !mal.enheter.some((y) => y.enhet_id === x.id)).map((x) => (
                  <SelectItem key={x.id} value={x.id}>{x.namn}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={nyTyp} onValueChange={(v) => setNyTyp(v as AnsvarTyp)}>
              <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="huvud">Huvudansvar</SelectItem>
                <SelectItem value="medaktor">Medaktör</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" disabled={!nyEnhet} onClick={lagg}>Lägg till</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
