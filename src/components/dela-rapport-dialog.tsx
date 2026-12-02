import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Link2, Mail, Plus, Search, Send, X } from "lucide-react";
import { toast } from "sonner";
import { fetchProfiler } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const EPOST_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function kopieraText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback nedan */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Delning av en rapport: välj mottagare bland verktygets användare eller
 * skriv in fria e-postadresser, lägg till ett meddelande och skicka.
 */
export function DelaRapportDialog({
  rapportTitel,
  lank,
}: {
  rapportTitel: string;
  lank: string;
}) {
  const [open, setOpen] = useState(false);
  const [sok, setSok] = useState("");
  const [fri, setFri] = useState("");
  const [valda, setValda] = useState<string[]>([]);
  const [meddelande, setMeddelande] = useState("");

  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const traffar = useMemo(() => {
    const q = sok.trim().toLowerCase();
    return (profiler.data ?? [])
      .filter((p) => !!p.epost)
      .filter(
        (p) =>
          !q ||
          (p.namn ?? "").toLowerCase().includes(q) ||
          (p.epost ?? "").toLowerCase().includes(q),
      );
  }, [profiler.data, sok]);

  const toggle = (epost: string) =>
    setValda((v) => (v.includes(epost) ? v.filter((e) => e !== epost) : [...v, epost]));

  const laggTillFri = () => {
    const kandidater = fri
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const ogiltiga = kandidater.filter((e) => !EPOST_RE.test(e));
    if (ogiltiga.length) {
      toast.error(`Ogiltig e-postadress: ${ogiltiga.join(", ")}`);
      return;
    }
    setValda((v) => [...new Set([...v, ...kandidater])]);
    setFri("");
  };

  const namnFor = (epost: string) =>
    (profiler.data ?? []).find((p) => p.epost === epost)?.namn || epost;

  const brodtext = `${meddelande.trim() ? `${meddelande.trim()}\n\n` : ""}Rapport: ${rapportTitel}\n${lank}\n\nSkickat från Rodret.`;

  const skicka = () => {
    if (valda.length === 0) {
      toast.error("Lägg till minst en mottagare");
      return;
    }
    const url = `mailto:${encodeURIComponent(valda.join(","))}?subject=${encodeURIComponent(
      `Rapport: ${rapportTitel}`,
    )}&body=${encodeURIComponent(brodtext)}`;
    window.open(url, "_blank");
    toast.success(`E-post förberedd till ${valda.length} mottagare`, {
      description: "Ditt e-postprogram öppnas med rapportlänken ifylld.",
    });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Link2 className="mr-1.5 h-4 w-4" /> Dela
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-brand-teal" /> Dela rapporten
          </DialogTitle>
          <DialogDescription>
            Välj mottagare bland verktygets användare eller skriv in e-postadresser.
          </DialogDescription>
        </DialogHeader>

        {valda.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {valda.map((e) => (
              <Badge key={e} variant="outline" className="gap-1 py-1 pl-2 pr-1 font-sans text-xs">
                {namnFor(e)}
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                  onClick={() => toggle(e)}
                  title="Ta bort"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-xs uppercase text-muted-foreground">Användare i verktyget</Label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={sok}
              onChange={(e) => setSok(e.target.value)}
              placeholder="Sök namn eller e-post…"
              className="h-9 pl-8"
            />
          </div>
          <div className="max-h-44 overflow-y-auto rounded-md border border-border">
            {profiler.isLoading && (
              <p className="px-3 py-2 text-sm text-muted-foreground">Laddar användare…</p>
            )}
            {!profiler.isLoading && traffar.length === 0 && (
              <p className="px-3 py-2 text-sm text-muted-foreground">Ingen användare matchar.</p>
            )}
            {traffar.map((p) => {
              const vald = valda.includes(p.epost!);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggle(p.epost!)}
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
                    <span className="block truncate font-sans">{p.namn || p.epost}</span>
                    {p.namn && (
                      <span className="block truncate text-xs text-muted-foreground">{p.epost}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs uppercase text-muted-foreground">Annan e-postadress</Label>
          <div className="flex gap-2">
            <Input
              value={fri}
              onChange={(e) => setFri(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  laggTillFri();
                }
              }}
              placeholder="person-c63a05ba@example.invalid"
              className="h-9"
            />
            <Button type="button" variant="outline" size="sm" onClick={laggTillFri}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs uppercase text-muted-foreground">Meddelande (valfritt)</Label>
          <Textarea
            value={meddelande}
            onChange={(e) => setMeddelande(e.target.value)}
            rows={3}
            placeholder="Hej! Här kommer rapporten för perioden…"
          />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={async () => {
              const ok = await kopieraText(lank);
              ok
                ? toast.success("Länk kopierad", { description: lank })
                : toast.message("Kopiera länken manuellt", { description: lank, duration: 15000 });
            }}
          >
            <Link2 className="mr-1.5 h-4 w-4" /> Kopiera länk
          </Button>
          <Button type="button" onClick={skicka} disabled={valda.length === 0}>
            <Send className="mr-1.5 h-4 w-4" /> Skicka till {valda.length || "…"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
