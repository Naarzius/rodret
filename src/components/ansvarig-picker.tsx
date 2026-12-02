import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, Mail, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { fetchProfiler } from "@/lib/data";
import { bjudInTeammedlem } from "@/lib/team-invite.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Väljare för ansvarig på en aktivitet. Man väljer person ur listan över
 * användare i verktyget – finns inte personen kan man bjuda in hen direkt
 * och samtidigt sätta behörighet på enheten.
 */
export function AnsvarigPicker({
  value,
  onChange,
  onChangeId,
  enhetId,
  placeholder = "Välj ansvarig…",
  tillatnaIds,
  tomText,
}: {
  value: string;
  onChange: (namn: string) => void;
  /** Valfri: får användarens id när en person med konto väljs. */
  onChangeId?: (userId: string | null) => void;
  enhetId?: string | null;
  placeholder?: string;
  /** Valfri: visa bara dessa personer, i denna ordning. Döljer inbjudan. */
  tillatnaIds?: string[] | null;
  tomText?: string;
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

  const traffar = useMemo(() => {
    const q = sok.trim().toLowerCase();
    const alla = profiler.data ?? [];
    const bas = tillatnaIds
      ? tillatnaIds.map((id) => alla.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)
      : alla;
    return bas.filter((p) =>
      !q ? true : (p.namn ?? "").toLowerCase().includes(q) || (p.epost ?? "").toLowerCase().includes(q),
    );
  }, [profiler.data, sok, tillatnaIds]);

  const valj = (namn: string, userId: string | null = null) => {
    onChange(namn);
    onChangeId?.(userId);
    setOpen(false);
    setSok("");
  };

  const skickaInbjudan = async () => {
    if (!enhetId) return toast.error("Enhet saknas – kan inte sätta behörighet.");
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
        description: `${nyNamn.trim()} har nu behörighet på enheten.`,
      });
      qc.invalidateQueries({ queryKey: ["profiler"] });
      qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
      valj(res.namn ?? nyNamn.trim(), res.user_id);
      setBjudLage(false);
      setNyNamn(""); setNyEpost(""); setKanMal(false);
    } catch (e) {
      toast.error("Kunde inte bjuda in", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setBjudLage(false); }}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-between font-normal">
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value || placeholder}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] p-0">
        {!bjudLage ? (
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
            <div className="max-h-56 overflow-y-auto py-1">
              {profiler.isLoading && (
                <p className="px-3 py-2 text-sm text-muted-foreground">Laddar användare…</p>
              )}
              {!profiler.isLoading && traffar.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted-foreground">{tillatnaIds ? (tomText ?? "Ingen träff.") : "Ingen träff – bjud in personen nedan."}</p>
              )}
              {traffar.map((p) => {
                const namn = p.namn || p.epost || "Namnlös";
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => valj(namn, p.id)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {value === namn && <Check className="h-3.5 w-3.5 text-brand-teal" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-sans">{namn}</span>
                      {p.namn && p.epost && (
                        <span className="block truncate text-xs text-muted-foreground">{p.epost}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="border-t p-2">
              {!tillatnaIds && <Button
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
              </Button>}
              {value && (
                <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground"
                  onClick={() => valj("")}>
                  Ta bort ansvarig
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-3 p-3">
            <div className="flex items-center gap-2 font-sans text-sm font-semibold">
              <Mail className="h-4 w-4 text-brand-red" /> Bjud in till Rodret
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
        )}
      </PopoverContent>
    </Popover>
  );
}
