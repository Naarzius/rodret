import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import { DatumFalt } from "@/components/datum-falt";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { Aktivitetsmedverkande, MedverkandeLista } from "@/components/aktivitetsmedverkande";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";

type Aktivitet = {
  titel: string;
  beskrivning: string;
  ansvarig: string;
  ansvarig_user_id?: string | null;
  medverkande_user_ids?: string[];
  hela_teamet?: boolean;
  deadline: string;
  sparad?: boolean;
};

/** Local form completion never writes independently of the parent goal. */
export function AktivitetslistaFormular<T extends Aktivitet>({ aktiviteter, enhetId, onChange, onRemove, onAdd }: {
  aktiviteter: T[];
  enhetId: string;
  onChange: (index: number, patch: Partial<Aktivitet>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  const redigerar = aktiviteter.some((a) => a.sparad === false);
  return (
    <div className="space-y-4">
      {aktiviteter.length > 0 && <h3 className="font-sans font-semibold">Aktiviteter ({aktiviteter.length} st)</h3>}
      <ol className="divide-y divide-border border-y border-border">
        {aktiviteter.map((a, i) => {
          const oppen = a.sparad === false;
          return (
            <li key={i} className={oppen ? "bg-muted/40 px-3 py-4 sm:px-4" : "py-4"}>
              <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3 sm:flex">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-sans font-bold tabular-nums text-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h4 className="font-sans font-semibold">Aktivitet {i + 1}</h4>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {oppen ? <><Pencil className="h-3.5 w-3.5" /> Redigeras</> : <><Check className="h-3.5 w-3.5" /> Klar i formuläret</>}
                    </span>
                  </div>
                  {!oppen && <>
                    <p className="mt-1 break-words font-sans font-semibold">{a.titel || "Namnlös aktivitet"}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{a.ansvarig || "Ingen ansvarig vald"}{a.deadline ? ` · Klar senast ${a.deadline}` : ""}</p>
                    {a.hela_teamet ? <p className="text-xs text-muted-foreground">Medverkande: hela teamet</p> : <MedverkandeLista ids={medverkandeIds(a.medverkande_user_ids, a.ansvarig_user_id)} />}
                  </>}
                </div>
                <div className="col-start-2 flex justify-end gap-2 sm:shrink-0">
                  {!oppen && <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" disabled={redigerar} aria-label={`Redigera aktivitet ${i + 1}`} title={`Redigera aktivitet ${i + 1}`} onClick={() => onChange(i, { sparad: false })}><Pencil /></Button>}
                  <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-destructive" aria-label={`Ta bort aktivitet ${i + 1}`} title={`Ta bort aktivitet ${i + 1}`} onClick={() => onRemove(i)}><Trash2 /></Button>
                </div>
              </div>
              {oppen && <div className="mt-4 space-y-4 sm:ml-12">
                <div className="space-y-1">
                  <Label htmlFor={`aktivitet-${i}-titel`}>Vad ska göras? (aktivitetens namn)</Label>
                  <Input id={`aktivitet-${i}-titel`} value={a.titel} onChange={(e) => onChange(i, { titel: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Beskriv aktiviteten</Label>
                  <RichText rows={3} value={a.beskrivning} onChange={(e) => onChange(i, { beskrivning: e.target.value })} />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1"><Label>Huvudansvarig för aktiviteten</Label>
                    <AnsvarigPicker value={a.ansvarig} enhetId={enhetId || null} onChange={(ansvarig) => onChange(i, { ansvarig })} onChangeId={(ansvarig_user_id) => onChange(i, { ansvarig_user_id })} />
                  </div>
                  <div className="space-y-1"><Label>Klar senast (slutdatum)</Label>
                    <DatumFalt value={a.deadline} onChange={(deadline) => onChange(i, { deadline })} />
                  </div>
                </div>
                <Aktivitetsmedverkande value={a.medverkande_user_ids} huvudansvarig={a.ansvarig_user_id} onChange={(medverkande_user_ids) => onChange(i, { medverkande_user_ids })} helaTeamet={a.hela_teamet ?? false} onHelaTeametChange={(hela_teamet) => onChange(i, { hela_teamet })} />
                <div className="flex justify-end"><Button className="min-h-11" disabled={!a.titel.trim()} onClick={() => onChange(i, { sparad: true })}><Check /> Klar med aktivitet {i + 1}</Button></div>
              </div>}
            </li>
          );
        })}
      </ol>
      <Button variant="outline" className="min-h-11 w-full whitespace-normal border-dashed" disabled={redigerar} onClick={onAdd}><Plus />{aktiviteter.length ? "Lägg till en till aktivitet" : "Lägg till aktivitet"}</Button>
      {aktiviteter.length > 0 && <p className="text-sm text-muted-foreground">Aktiviteterna sparas tillsammans med målet när du sparar dina ändringar.</p>}
    </div>
  );
}