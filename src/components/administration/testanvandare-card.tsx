import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import {
  fetchAllaBehorigheter,
  fetchOrganisationsenheter,
  fetchProfiler,
  type EnhetRoll,
} from "@/lib/data";
import { skapaTestanvandare, raderaTestanvandare } from "@/lib/anvandare.functions";
import { TEST_DOMAN, arTestkonto } from "@/lib/test-anvandare";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { FlaskConical, Copy, Trash2, Plus, KeyRound } from "lucide-react";

type SystemRoll = "admin" | "controller" | "ledning" | "internkontroll_ansvarig";

const ENHET_ROLLER: { value: EnhetRoll; label: string; kort: string }[] = [
  { value: "enhetschef", label: "Enhetschef", kort: "Full chefsvy – skapa mål, kommentera, skicka in perioden." },
  { value: "medarbetare", label: "Medarbetare", kort: "Uppdatera mätvärden och kommentera – kan ej skicka in." },
  { value: "lasare", label: "Läsare", kort: "Endast läsbehörighet." },
];

const SYSTEM_VAL: { value: SystemRoll; label: string }[] = [
  { value: "controller", label: "Controller" },
  { value: "ledning", label: "Ledning" },
  { value: "internkontroll_ansvarig", label: "Internkontrollansvarig" },
  { value: "admin", label: "Admin" },
];

function slugga(namn: string) {
  return namn
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "")
    .slice(0, 30);
}

function slumpaLosenord() {
  const tecken = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint32Array(14);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => tecken[n % tecken.length]).join("");
}

export function TestanvandareCard() {
  const qc = useQueryClient();
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const beh = useQuery({ queryKey: ["behorigheter-alla"], queryFn: fetchAllaBehorigheter });

  const skapaFn = useServerFn(skapaTestanvandare);
  const raderaFn = useServerFn(raderaTestanvandare);

  const [open, setOpen] = useState(false);
  const [namn, setNamn] = useState("");
  const [enhetId, setEnhetId] = useState<string | null>(null);
  const [enhetRoll, setEnhetRoll] = useState<EnhetRoll>("enhetschef");
  const [systemRoll, setSystemRoll] = useState<SystemRoll | "ingen">("ingen");
  const [affarsplan, setAffarsplan] = useState(false);
  const [losenord, setLosenord] = useState(() => slumpaLosenord());
  const [busy, setBusy] = useState(false);
  const [senaste, setSenaste] = useState<{ epost: string; losenord: string } | null>(null);

  const testkonton = useMemo(
    () => (profiler.data ?? []).filter((p) => arTestkonto(p.epost)),
    [profiler.data],
  );
  const orgById = useMemo(
    () => new Map((orgs.data ?? []).map((o) => [o.id, o])),
    [orgs.data],
  );

  const anvandarnamn = slugga(namn) || "testchef";
  const epost = `${anvandarnamn}@${TEST_DOMAN}`;

  const kopiera = (text: string, vad: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(`${vad} kopierat`);
  };

  const skapa = async () => {
    if (!namn.trim()) return toast.error("Fyll i ett namn");
    setBusy(true);
    try {
      await skapaFn({
        data: {
          namn: namn.trim(),
          anvandarnamn,
          losenord,
          enhet_id: enhetId,
          enhet_roll: enhetRoll,
          system_roller: systemRoll === "ingen" ? [] : [systemRoll],
          affarsplan,
        },
      });
      setSenaste({ epost, losenord });
      toast.success("Testanvändare skapad", { description: `Logga in med ${epost}` });
      setOpen(false);
      setNamn("");
      setLosenord(slumpaLosenord());
      qc.invalidateQueries({ queryKey: ["profiler"] });
      qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
      qc.invalidateQueries({ queryKey: ["roller"] });
    } catch (e) {
      toast.error("Kunde inte skapa testanvändare", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setBusy(false);
    }
  };

  const radera = async (userId: string, namnEllerEpost: string) => {
    if (!confirm(`Radera testkontot ${namnEllerEpost}? All data kopplad till kontot tas bort.`)) return;
    try {
      await raderaFn({ data: { user_id: userId } });
      toast.success("Testkonto raderat");
      qc.invalidateQueries({ queryKey: ["profiler"] });
      qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
    } catch (e) {
      toast.error("Kunde inte radera", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    }
  };

  return (
    <Card className="overflow-hidden border-border/70 bg-card shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 border-b border-border bg-gradient-to-r from-brand-teal/10 via-card to-card pb-3">
        <div className="flex items-center gap-2.5">
          <span className="h-5 w-1.5 rounded-full bg-brand-teal" />
          <FlaskConical className="h-4 w-4 text-brand-teal" />
          <CardTitle className="text-lg font-extrabold tracking-tight">Testanvändare</CardTitle>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" /> Skapa testanvändare
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] w-[calc(100vw-2rem)] max-w-lg overflow-x-hidden overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Skapa testanvändare</DialogTitle>
              <DialogDescription>
                Kontot skapas direkt med lösenord – inget mejl skickas och ingen kollega behövs.
                Logga in i ett privat fönster för att testa flödet som den rollen.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Namn på testpersonen *</Label>
                <Input
                  value={namn}
                  onChange={(e) => setNamn(e.target.value)}
                  placeholder="Test Chef Kundservice"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Inloggning blir <span className="font-mono">{epost}</span>
                </p>
              </div>

              <div>
                <Label>Lösenord</Label>
                <div className="flex gap-2">
                  <Input value={losenord} onChange={(e) => setLosenord(e.target.value)} className="font-mono" />
                  <Button type="button" variant="outline" onClick={() => setLosenord(slumpaLosenord())}>
                    <KeyRound className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label>Enhet som kontot ska ha behörighet på</Label>
                <EnhetTreeSelect
                  enheter={orgs.data ?? []}
                  value={enhetId ?? ""}
                  onChange={(v) => setEnhetId(v || null)}
                  placeholder="Välj enhet"
                />
              </div>

              <div>
                <Label>Roll på enheten</Label>
                <Select value={enhetRoll} onValueChange={(v) => setEnhetRoll(v as EnhetRoll)}>
                  <SelectTrigger className="w-full min-w-0">
                    <span className="truncate">
                      {ENHET_ROLLER.find((r) => r.value === enhetRoll)?.label ?? "Välj roll"}
                    </span>
                  </SelectTrigger>
                  <SelectContent className="max-w-[min(28rem,calc(100vw-3rem))]">
                    {ENHET_ROLLER.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        <span className="block font-medium">{r.label}</span>
                        <span className="block text-xs text-muted-foreground">{r.kort}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Systemroll (valfritt)</Label>
                <Select value={systemRoll} onValueChange={(v) => setSystemRoll(v as SystemRoll | "ingen")}>
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue className="truncate" />
                  </SelectTrigger>
                  <SelectContent className="max-w-[min(28rem,calc(100vw-3rem))]">
                    <SelectItem value="ingen">Ingen – vanlig chef/medarbetare</SelectItem>
                    {SYSTEM_VAL.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
                <div>
                  <div className="text-sm font-semibold">Målgranskare</div>
                  <p className="font-serif text-xs text-muted-foreground">
                    För att testa granskning och godkännande av mål.
                  </p>
                </div>
                <Switch checked={affarsplan} onCheckedChange={setAffarsplan} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
              <Button onClick={skapa} disabled={busy}>
                {busy ? "Skapar…" : "Skapa konto"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <p className="font-serif text-sm text-muted-foreground">
          Skapa egna testkonton med valfri behörighet för att se verktyget precis som en chef,
          controller eller granskare gör. Kontona är färdigaktiverade – öppna ett privat
          webbläsarfönster, logga in med uppgifterna nedan och testa hela flödet. Radera kontot när du är klar.
        </p>

        {senaste && (
          <div className="rounded-lg border border-brand-teal/40 bg-brand-teal/5 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-brand-teal">
              Inloggningsuppgifter (visas bara nu)
            </div>
            <div className="mt-2 space-y-1 font-mono text-sm">
              <div className="flex items-center gap-2">
                <span className="flex-1 break-all">{senaste.epost}</span>
                <Button size="sm" variant="ghost" onClick={() => kopiera(senaste.epost, "E-post")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex-1 break-all">{senaste.losenord}</span>
                <Button size="sm" variant="ghost" onClick={() => kopiera(senaste.losenord, "Lösenord")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Aktiva testkonton ({testkonton.length})
          </div>
          {testkonton.length === 0 ? (
            <p className="font-serif text-xs text-muted-foreground">Inga testkonton skapade ännu.</p>
          ) : (
            <div className="space-y-2">
              {testkonton.map((p) => {
                const mina = (beh.data ?? []).filter((b) => b.user_id === p.id);
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-sans font-bold">
                        {p.namn ?? p.epost}
                        <Badge className="bg-brand-teal text-xs text-white">Test</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">{p.epost}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {mina.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Ingen enhetsbehörighet</span>
                        ) : (
                          mina.map((m) => (
                            <Badge key={m.id} variant="outline" className="text-xs">
                              {orgById.get(m.enhet_id)?.namn ?? "Okänd enhet"} · {m.roll}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-brand-red"
                      onClick={() => radera(p.id, p.namn ?? p.epost ?? "")}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Radera
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
