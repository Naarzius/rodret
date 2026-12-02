import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Leaf, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Verksamhetsmal } from "@/lib/data";
import { hallbarhetInskickHinder } from "@/lib/hallbarhetsbedomning";

/** Skicka in flera sparade utkast för granskning på en gång. */
export function SkickaInUtkast({ mal, enhetNamn, enskilt = false }: { mal: Verksamhetsmal[]; enhetNamn: (id: string) => string; enskilt?: boolean }) {
  const { user } = useAuth();
  const perm = usePermissions();
  const qc = useQueryClient();
  const utkast = useMemo(
    () => mal.filter((m) => (m.status === "utkast" || m.status === "avvisad") && perm.kanRedigeraMalI(m.enhet_id, m.delomrade_id)),
    [mal, perm],
  );
  const [oppen, setOppen] = useState(false);
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [visaKomplettering, setVisaKomplettering] = useState(false);
  const kompletteringar = utkast.filter((m) => valda.has(m.id) && hallbarhetInskickHinder(m));

  if (!utkast.length) return null;

  const oppna = () => { setValda(new Set(utkast.map((m) => m.id))); setVisaKomplettering(false); setOppen(true); };
  const vaxla = (id: string) => {
    const n = new Set(valda);
    if (n.has(id)) n.delete(id); else n.add(id);
    setValda(n);
  };

  const skickaIn = async () => {
    const ids = Array.from(valda);
    if (!ids.length) return;
    const hinder = utkast.filter((m) => ids.includes(m.id) && hallbarhetInskickHinder(m));
    if (hinder.length) {
      setVisaKomplettering(true);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({ status: "inskickad", inskickad_at: new Date().toISOString(), avvisad_kommentar: null })
      .in("id", ids);
    if (!error && user) {
      await supabase.from("mal_kommentar").insert(
        ids.map((id) => ({ mal_id: id, forfattare_id: user.id, typ: "inskickad", meddelande: "Målet inskickat för granskning." })),
      );
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte skicka in", { description: error.message });
    toast.success(ids.length === 1 ? "1 mål är inskickat för granskning" : `${ids.length} mål är inskickade för granskning`);
    qc.invalidateQueries({ queryKey: ["mal-lista"] });
    ids.forEach((id) => {
      qc.invalidateQueries({ queryKey: ["mal", id] });
      qc.invalidateQueries({ queryKey: ["kommentarer", id] });
    });
    setOppen(false);
  };

  return (
    <>
      <Button size="sm" className="h-auto min-h-9 whitespace-normal" onClick={oppna}>
        <Send className="mr-1.5 h-4 w-4 shrink-0" /> Skicka in för granskning{enskilt ? "" : ` (${utkast.length})`}
      </Button>
      <Dialog open={oppen} onOpenChange={setOppen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Skicka in mål för granskning</DialogTitle>
          </DialogHeader>
          <p className="font-serif text-sm text-muted-foreground">
            {enskilt
              ? "Målet skickas till Målgranskarna. Ni kan fortsätta redigera och komplettera det under granskningen."
              : "Välj de mål som är färdiga för granskning av Målgranskarna. Ni kan fortsätta redigera och komplettera dem. Övriga mål ligger kvar hos er."}
          </p>
          <div className="flex justify-end gap-3 text-xs">
            <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setValda(new Set(utkast.map((m) => m.id)))}>Välj alla</button>
            <button type="button" className="font-semibold text-muted-foreground hover:underline" onClick={() => setValda(new Set())}>Välj inga</button>
          </div>
          <ul className="max-h-80 divide-y divide-border/60 overflow-y-auto rounded-lg border border-border/60">
            {utkast.map((m) => (
              <li key={m.id}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-muted/40">
                  <Checkbox checked={valda.has(m.id)} onCheckedChange={() => vaxla(m.id)} className="mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{m.titel}</span>
                    <span className="block text-xs text-muted-foreground">
                      {enhetNamn(m.enhet_id)}{m.status === "avvisad" ? " · Tillbaka för komplettering" : " · Utkast"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {visaKomplettering && kompletteringar.length > 0 && (
            <section role="status" aria-label="Komplettera hållbarhetsfrågan" className="space-y-3 rounded-lg border border-brand-teal/30 bg-brand-teal/5 p-4">
              <div className="flex items-start gap-2">
                <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm font-semibold">Svara på hållbarhetsfrågan först</h3>
                  <p className="text-sm text-muted-foreground">Välj Ja eller Nej. Vid Ja väljer du område och beskriver hur målet bidrar. Spara sedan och skicka in målet igen.</p>
                </div>
              </div>
              <ul className="space-y-3">
                {kompletteringar.map((m) => (
                  <li key={m.id} className="min-w-0 space-y-2">
                    <p className="break-words text-sm font-medium">{m.titel}</p>
                    <Button asChild size="sm" variant="outline" className="h-auto min-h-9 whitespace-normal">
                      <Link to="/mal/redigera/$malId" params={{ malId: m.id }} search={{ steg: "hallbarhet" }} onClick={() => setOppen(false)}>
                        Komplettera hållbarhet <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOppen(false)}>Avbryt</Button>
            <Button onClick={skickaIn} disabled={busy || valda.size === 0 || (visaKomplettering && kompletteringar.length > 0)}>
              <Send className="mr-1.5 h-4 w-4" />
              {busy ? "Skickar…" : enskilt ? "Skicka in målet" : `Skicka in ${valda.size} mål`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
