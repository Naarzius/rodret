import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, Crown, Mail, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { fetchProfiler, type MalAnsvarigVal } from "@/lib/data";
import { bjudInTeammedlem } from "@/lib/team-invite.functions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Väljare för ansvariga på ett verksamhetsmål – kopplat till riktiga
 * användarkonton. Kontrollerad komponent: anroparen äger listan och sparar den.
 */
export function MalAnsvarigaPicker({
  value,
  onChange,
  disabled,
  enhetId,
}: {
  value: MalAnsvarigVal[];
  onChange: (next: MalAnsvarigVal[]) => void;
  disabled?: boolean;
  /** Enheten personen ska få behörighet på när man bjuder in någon ny. */
  enhetId?: string | null;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [sok, setSok] = useState("");
  const [bjudLage, setBjudLage] = useState(false);
  const [nyNamn, setNyNamn] = useState("");
  const [nyEpost, setNyEpost] = useState("");
  const [nyRoll, setNyRoll] = useState<"enhetschef" | "medarbetare" | "lasare">("medarbetare");
  const [kanMal, setKanMal] = useState(false);
  const [busy, setBusy] = useState(false);
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const bjudIn = useServerFn(bjudInTeammedlem);

  const skickaInbjudan = async () => {
    if (!enhetId) return toast.error("Välj enhet först – personen behöver behörighet på en enhet.");
    if (!nyNamn.trim() || !nyEpost.trim()) return toast.error("Fyll i namn och e-post.");
    setBusy(true);
    try {
      const res = await bjudIn({
        data: {
          epost: nyEpost.trim(),
          namn: nyNamn.trim(),
          enhet_id: enhetId,
          roll: nyRoll,
          kan_redigera_mal: kanMal,
        },
      });
      toast.success(res.inbjuden ? "Inbjudan skickad" : "Personen fanns redan – behörighet uppdaterad", {
        description: `${nyNamn.trim()} är nu vald som ansvarig.`,
      });
      qc.invalidateQueries({ queryKey: ["profiler"] });
      qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
      if (res.user_id) {
        onChange([...value, { user_id: res.user_id, huvudansvarig: value.length === 0 }]);
      }
      setBjudLage(false);
      setNyNamn(""); setNyEpost(""); setKanMal(false); setSok("");
    } catch (e) {
      toast.error("Kunde inte bjuda in", { description: e instanceof Error ? e.message : "Försök igen" });
    } finally {
      setBusy(false);
    }
  };

  const namnFor = (userId: string) => {
    const p = profiler.data?.find((x) => x.id === userId);
    return p?.namn || p?.epost || "Okänd användare";
  };

  const traffar = useMemo(() => {
    const q = sok.trim().toLowerCase();
    return (profiler.data ?? []).filter((p) => {
      if (!q) return true;
      return (p.namn ?? "").toLowerCase().includes(q) || (p.epost ?? "").toLowerCase().includes(q);
    });
  }, [profiler.data, sok]);

  const toggle = (userId: string) => {
    const finns = value.some((v) => v.user_id === userId);
    if (finns) {
      const kvar = value.filter((v) => v.user_id !== userId);
      // Säkerställ att någon är huvudansvarig om det finns kvar personer.
      if (kvar.length && !kvar.some((v) => v.huvudansvarig)) kvar[0]!.huvudansvarig = true;
      onChange(kvar);
    } else {
      onChange([...value, { user_id: userId, huvudansvarig: value.length === 0 }]);
    }
  };

  const setHuvud = (userId: string) => {
    onChange(value.map((v) => ({ ...v, huvudansvarig: v.user_id === userId })));
  };

  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          "flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-card px-1.5 py-1",
          disabled && "opacity-70",
        )}
      >
        {value.map((v) => (
          <Badge
            key={v.user_id}
            variant="outline"
            className={cn(
              "gap-1 border bg-background py-0.5 pl-2 pr-1 font-sans text-xs",
              v.huvudansvarig ? "border-brand-teal/50 text-brand-teal" : "border-border text-foreground",
            )}
          >
            {v.huvudansvarig && <Crown className="h-3 w-3" />}
            {namnFor(v.user_id)}
            {!disabled && (
              <>
                {!v.huvudansvarig && (
                  <button
                    type="button"
                    title="Gör till huvudansvarig"
                    className="rounded p-0.5 text-muted-foreground hover:text-brand-teal"
                    onClick={() => setHuvud(v.user_id)}
                  >
                    <Crown className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  title="Ta bort"
                  className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                  onClick={() => toggle(v.user_id)}
                >
                  <X className="h-3 w-3" />
                </button>
              </>
            )}
          </Badge>
        ))}

        {!disabled && (
        <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setBjudLage(false); }}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 font-normal text-muted-foreground hover:text-foreground"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {value.length === 0 ? "Välj ansvariga…" : "Lägg till"}
              <ChevronDown className="h-3.5 w-3.5 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[320px] p-0">
            {bjudLage ? (
              <div className="space-y-3 p-3">
                <div className="flex items-center gap-2 font-sans text-sm font-semibold">
                  <Mail className="h-4 w-4 text-brand-red" /> Bjud in ny person
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Namn</Label>
                  <Input className="h-8" value={nyNamn} onChange={(e) => setNyNamn(e.target.value)} placeholder="För- och efternamn" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">E-post</Label>
                  <Input className="h-8" type="email" value={nyEpost} onChange={(e) => setNyEpost(e.target.value)} placeholder="person-c63a05ba@example.invalid" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Roll på enheten</Label>
                  <Select value={nyRoll} onValueChange={(v) => setNyRoll(v as typeof nyRoll)}>
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medarbetare">Medarbetare</SelectItem>
                      <SelectItem value="lasare">Läsare</SelectItem>
                      <SelectItem value="enhetschef">Enhetschef</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={kanMal} onChange={(e) => setKanMal(e.target.checked)} />
                  Får registrera och redigera mål
                </label>
                <div className="flex gap-2">
                  <Button size="sm" onClick={skickaInbjudan} disabled={busy}>
                    {busy ? "Skickar…" : "Skicka inbjudan"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setBjudLage(false)}>Avbryt</Button>
                </div>
              </div>
            ) : (
              <>
            <div className="border-b p-2">
              <Input
                autoFocus
                value={sok}
                onChange={(e) => setSok(e.target.value)}
                placeholder="Sök namn eller e-post…"
                className="h-8"
              />
            </div>
            <div className="max-h-64 overflow-y-auto py-1">
              {profiler.isLoading && (
                <p className="px-3 py-2 text-sm text-muted-foreground">Laddar användare…</p>
              )}
              {!profiler.isLoading && traffar.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted-foreground">Ingen användare matchar sökningen.</p>
              )}
              {traffar.map((p) => {
                const vald = value.some((v) => v.user_id === p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p.id)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        vald ? "border-brand-teal bg-brand-teal text-white" : "border-border",
                      )}
                    >
                      {vald && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-sans">{p.namn || p.epost || "Namnlös"}</span>
                      {p.namn && p.epost && (
                        <span className="block truncate text-xs text-muted-foreground">{p.epost}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="border-t p-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setBjudLage(true);
                  setNyNamn(sok.includes("@") ? "" : sok);
                  setNyEpost(sok.includes("@") ? sok : "");
                }}
              >
                <UserPlus className="mr-2 h-4 w-4" /> Bjud in ny person…
              </Button>
            </div>
              </>
            )}
          </PopoverContent>
        </Popover>
        )}
      </div>


      {value.length > 1 && (
        <p className="text-xs text-muted-foreground">
          Kronan markerar huvudansvarig – klicka på kronan vid en person för att byta.
        </p>
      )}
    </div>
  );
}

/** Läsvy: namnen på målets ansvariga. */
export function MalAnsvarigaLista({ ansvariga }: { ansvariga: MalAnsvarigVal[] }) {
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  if (ansvariga.length === 0) return <>—</>;
  const namn = (userId: string) => {
    const p = profiler.data?.find((x) => x.id === userId);
    return p?.namn || p?.epost || "Okänd";
  };
  const sorterade = [...ansvariga].sort((a, b) => Number(b.huvudansvarig) - Number(a.huvudansvarig));
  return <>{sorterade.map((a) => namn(a.user_id) + (a.huvudansvarig && ansvariga.length > 1 ? " (huvud)" : "")).join(", ")}</>;
}
