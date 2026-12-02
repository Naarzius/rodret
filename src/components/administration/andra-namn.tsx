import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { andraAnvandarnamn } from "@/lib/anvandare.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";

export function AndraNamn({ userId, namn, epost }: { userId: string; namn: string | null; epost: string | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(namn ?? "");
  const [busy, setBusy] = useState(false);
  const save = useServerFn(andraAnvandarnamn);
  const qc = useQueryClient();

  const spara = async () => {
    if (!value.trim() || busy) return;
    setBusy(true);
    try {
      await save({ data: { user_id: userId, namn: value.trim() } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profiler"] }),
        qc.invalidateQueries({ queryKey: ["behorigheter-alla"] }),
      ]);
      toast.success("Namnet är sparat");
      setOpen(false);
    } catch (error) {
      toast.error("Kunde inte ändra namnet", { description: error instanceof Error ? error.message : "Försök igen." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (busy) return; setOpen(next); if (next) setValue(namn ?? ""); }}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Ändra namn" aria-label={`Ändra namn för ${namn || epost || "användaren"}`}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(event) => { event.preventDefault(); void spara(); }}>
          <DialogHeader>
            <DialogTitle>Ändra namn</DialogTitle>
            <DialogDescription>{epost}</DialogDescription>
          </DialogHeader>
          <div className="my-5 space-y-2">
            <Label htmlFor={`namn-${userId}`}>För- och efternamn</Label>
            <Input id={`namn-${userId}`} autoFocus required maxLength={200} value={value} disabled={busy} onChange={(event) => setValue(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Avbryt</Button>
            <Button type="submit" disabled={busy || !value.trim()}>{busy ? "Sparar…" : "Spara"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}