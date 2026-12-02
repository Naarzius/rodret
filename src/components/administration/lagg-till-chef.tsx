import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, RefreshCw, UserMinus, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { fetchProfiler } from "@/lib/data";
import { bjudInTeammedlem } from "@/lib/team-invite.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Snabbval: gör en befintlig person till chef på enheten, eller bjud in en ny. */
export function LaggTillChef({
  enhetId,
  enhetNamn,
  ersatt = [],
}: {
  enhetId: string;
  enhetNamn: string;
  /** Nuvarande chefer (behörighets-id + användar-id) som ska bli medarbetare när en ny chef väljs. */
  ersatt?: { id: string; userId: string; namn?: string }[];
}) {
  const byt = ersatt.length > 0;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [sok, setSok] = useState("");
  const [nyLage, setNyLage] = useState(false);
  const [namn, setNamn] = useState("");
  const [epost, setEpost] = useState("");
  const [busy, setBusy] = useState(false);
  const [roll, setRoll] = useState<"enhetschef" | "vice_chef">("enhetschef");
  const vice = roll === "vice_chef";
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const bjudIn = useServerFn(bjudInTeammedlem);

  const traffar = useMemo(() => {
    const q = sok.trim().toLowerCase();
    return (profiler.data ?? [])
      .filter((p) => !q || (p.namn ?? "").toLowerCase().includes(q) || (p.epost ?? "").toLowerCase().includes(q))
      .slice(0, 30);
  }, [profiler.data, sok]);

  const spara = async (n: string, e: string) => {
    if (!n.trim() || !e.trim()) return toast.error("Namn och e-post behövs.");
    setBusy(true);
    try {
      const res = await bjudIn({
        data: { epost: e.trim(), namn: n.trim(), enhet_id: enhetId, roll, kan_redigera_mal: true },
      });
      const nyEpost = e.trim().toLowerCase();
      const nyUserId = (profiler.data ?? []).find((p) => (p.epost ?? "").toLowerCase() === nyEpost)?.id;
      const gamla = vice ? [] : ersatt.filter((g) => g.userId !== nyUserId).map((g) => g.id);
      if (gamla.length > 0) {
        const { error } = await supabase
          .from("enhet_behorighet")
          .update({ roll: "medarbetare", huvudansvarig: false })
          .in("id", gamla);
        if (error) throw error;
      }
      toast.success(res.inbjuden ? "Konto skapat" : vice ? "Vice chef tillagd" : byt ? "Chef bytt" : "Chef tillagd", {
        description: `${n.trim()} är nu ${vice ? "vice chef" : "chef"} för ${enhetNamn}.`,
      });
      qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
      qc.invalidateQueries({ queryKey: ["profiler"] });
      setOpen(false); setNyLage(false); setSok(""); setNamn(""); setEpost("");
    } catch (err) {
      toast.error("Det gick inte", { description: err instanceof Error ? err.message : "Försök igen" });
    } finally {
      setBusy(false);
    }
  };

  const taBort = async (g: { id: string; namn?: string }) => {
    if (!window.confirm(`Ta bort ${g.namn ?? "personen"} som chef för ${enhetNamn}? Personen blir kvar i teamet som medarbetare.`)) return;
    setBusy(true);
    const { error } = await supabase
      .from("enhet_behorighet")
      .update({ roll: "medarbetare", huvudansvarig: false })
      .eq("id", g.id);
    setBusy(false);
    if (error) return toast.error("Det gick inte", { description: "Försök igen om en stund." });
    toast.success("Chef borttagen", { description: `${g.namn ?? "Personen"} är nu medarbetare i ${enhetNamn}.` });
    qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setNyLage(false); }}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs">
          {byt ? (
            <><RefreshCw className="mr-1 h-3.5 w-3.5" /> Byt/lägg till chef</>
          ) : (
            <><UserPlus className="mr-1 h-3.5 w-3.5" /> Lägg till chef</>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-0">
        {!nyLage ? (
          <>
            <div className="border-b p-2">
              <p className="mb-1 px-1 text-xs font-semibold">Vad vill du göra?</p>
              <div className="mb-2 grid grid-cols-2 gap-1.5">
                {(["enhetschef", "vice_chef"] as const).map((r) => (
                  <button key={r} type="button" onClick={() => setRoll(r)}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold ${roll === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-accent"}`}>
                    {r === "enhetschef" ? (byt ? "Byt chef" : "Lägg till chef") : "Lägg till vice chef"}
                  </button>
                ))}
              </div>
              {vice && (
                <p className="mb-2 px-1 text-xs text-muted-foreground">
                  Vice chef får samma behörighet som chefen.{byt ? ` ${ersatt.map((g) => g.namn).filter(Boolean).join(", ") || "Nuvarande chef"} ligger kvar som chef.` : ""}
                </p>
              )}
              {byt && !vice && (
                <p className="mb-2 px-1 text-xs text-muted-foreground">
                  Personen du väljer ersätter {ersatt.map((g) => g.namn).filter(Boolean).join(", ") || "nuvarande chef"}, som blir kvar i teamet som redigerare.
                </p>
              )}
              <Input autoFocus className="h-8" value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Sök person…" />
            </div>
            <div className="max-h-56 overflow-y-auto py-1">
              {traffar.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted-foreground">Ingen träff – bjud in personen nedan.</p>
              )}
              {traffar.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy || !p.epost}
                  onClick={() => spara(p.namn || p.epost || "", p.epost || "")}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-50"
                >
                  <span className="block truncate">{p.namn || p.epost}</span>
                  {p.namn && p.epost && <span className="block truncate text-xs text-muted-foreground">{p.epost}</span>}
                </button>
              ))}
            </div>
            <div className="border-t p-2">
              {ersatt.map((g) => (
                <Button key={g.id} variant="ghost" size="sm" disabled={busy}
                  className="w-full justify-start text-destructive hover:text-destructive"
                  onClick={() => taBort(g)}>
                  <UserMinus className="mr-2 h-4 w-4" /> Ta bort {g.namn ?? "nuvarande chef"} som chef
                </Button>
              ))}
              <Button variant="ghost" size="sm" className="w-full justify-start"
                onClick={() => { setNyLage(true); setEpost(sok.includes("@") ? sok : ""); setNamn(sok.includes("@") ? "" : sok); }}>
                <Mail className="mr-2 h-4 w-4" /> Bjud in ny person…
              </Button>
            </div>
          </>
        ) : (
          <div className="space-y-3 p-3">
            <p className="text-sm font-semibold">Bjud in {vice ? "vice chef" : "chef"} för {enhetNamn}</p>
            <div className="space-y-1">
              <Label className="text-xs">Namn</Label>
              <Input className="h-8" value={namn} onChange={(e) => setNamn(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">E-post</Label>
              <Input className="h-8" type="email" value={epost} onChange={(e) => setEpost(e.target.value)} placeholder="person-c63a05ba@example.invalid" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => spara(namn, epost)}>{busy ? "Lägger till…" : "Lägg till"}</Button>
              <Button size="sm" variant="ghost" onClick={() => setNyLage(false)}>Avbryt</Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
