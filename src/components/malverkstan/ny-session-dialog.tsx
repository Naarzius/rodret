import { useAktivtAr, useVerksamhetsar } from "@/lib/verksamhetsar";
import { DelomradeValjare } from "@/components/delomrade-valjare";
import { useDelomraden } from "@/lib/delomraden";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { fetchOrganisationsenheter } from "@/lib/data";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { skapaSession, LAGE_BESKRIVNING, LAGE_LABEL, type SessionLage } from "@/lib/malverkstan";
import { cn } from "@/lib/utils";


export function NySessionDialog({
  open,
  onOpenChange,
  userId,
  onSkapad,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  userId: string;
  onSkapad: (sessionId: string) => void;
}) {
  const perm = usePermissions();
  const { scope } = useScope();
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });

  const valjbara = useMemo(
    () => sorteraHierarkiskt((orgs.data ?? []).filter((o) => perm.kanSkapaMalPaEnhet(o.id))),
    [orgs.data, perm],
  );

  const arLista = useVerksamhetsar().data ?? [];
  const planeringAr = arLista.filter((v) => v.status === "planering").map((v) => v.ar);
  const aktivtAr = useAktivtAr();
  const nastaAr = planeringAr.length > 0 ? Math.max(...planeringAr) : aktivtAr;
  const [enhetId, setEnhetId] = useState("");
  const [delomradeId, setDelomradeId] = useState("");
  const delomraden = useDelomraden();
  const [arVal, setAr] = useState<number | null>(null);
  const ar = arVal ?? nastaAr;
  const [datum, setDatum] = useState("");
  const [titel, setTitel] = useState("");
  const [rortTitel, setRortTitel] = useState(false);
  const [lage, setLage] = useState<SessionLage>("facilitator");
  const [anonyma, setAnonyma] = useState(true);
  const [busy, setBusy] = useState(false);


  // Förvälj enheten man står på, annars första enhet man får redigera på.
  useEffect(() => {
    if (!open || enhetId || valjbara.length === 0) return;
    const exakt = scope.mode === "enhet" ? valjbara.find((o) => o.id === scope.enhetId) : undefined;
    const egen = valjbara.find((o) => perm.egnaEnhetIds.includes(o.id));
    setEnhetId(exakt?.id ?? egen?.id ?? valjbara[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, valjbara.length]);

  const enhetNamn = valjbara.find((o) => o.id === enhetId)?.namn ?? "";
  const delomradeNamn = delomraden.data?.find((d) => d.id === delomradeId)?.namn;
  const forifylldTitel = `Verksamhetsplanering ${ar}${enhetNamn ? ` - ${enhetNamn}` : ""}${delomradeNamn ? ` · ${delomradeNamn}` : ""}`;
  const titelVarde = rortTitel ? titel : forifylldTitel;

  const spara = async () => {
    if (!enhetId) return toast.error("Välj vilken enhet målverkstaden gäller");
    if (!perm.kanRedigeraMalI(enhetId, delomradeId)) return toast.error("Välj ett delområde du ansvarar för.");
    setBusy(true);
    try {
      const s = await skapaSession({
        enhet_id: enhetId,
        delomrade_id: delomradeId || null,
        ar,
        titel: titelVarde.trim(),
        datum: datum || null,
        max_antal_mal: 0,
        max_affarsmal: 0,
        lage,
        anonyma_forslag: anonyma,

        deltagare: null,
        skapad_av: userId,
      });
      onOpenChange(false);
      setRortTitel(false);
      setTitel("");
      toast.success("Målverkstaden är skapad");
      onSkapad(s.id);
    } catch (e) {
      toast.error("Kunde inte skapa målverkstaden", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ny målverkstad</DialogTitle>
          <DialogDescription>
            Skapa en verkstad för planeringsdagen. Du kan ändra allt i efterhand.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Vilken enhet gäller det?</Label>
            <EnhetTreeSelect enheter={valjbara} value={enhetId} onChange={setEnhetId} />
          </div>
          <DelomradeValjare enhetId={enhetId} value={delomradeId} onChange={setDelomradeId} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Vilket år planerar ni för?</Label>
              <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[nastaAr, nastaAr + 1].map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Datum för planeringsdagen</Label>
              <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Titel</Label>
            <Input
              value={titelVarde}
              onChange={(e) => { setRortTitel(true); setTitel(e.target.value); }}
            />
          </div>
          <p className="rounded-lg border border-dashed border-border p-3 font-serif text-xs leading-relaxed text-muted-foreground">
            Du behöver inte bestämma hur många mål ni ska landa i nu. När ni prioriterar föreslår
            Rodret ett rimligt antal utifrån enhetens storlek och hur förra året gick.
          </p>

          <div className="flex items-start gap-3 rounded-lg border border-border p-3">
            <Switch checked={anonyma} onCheckedChange={setAnonyma} />
            <div>
              <div className="font-sans text-sm font-semibold">Anonyma förslag</div>
              <p className="text-xs text-muted-foreground">
                Vem som lämnat ett förslag syns bara för dig som leder verkstaden.
              </p>
            </div>
          </div>

        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Avbryt</Button>
          <Button onClick={spara} disabled={busy}>
            {busy ? "Skapar…" : "Skapa målverkstad"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
