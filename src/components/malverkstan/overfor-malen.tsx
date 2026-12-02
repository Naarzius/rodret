import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { uppdateraForslag, type Planeringsforslag, type Planeringssession } from "@/lib/malverkstan";
import { overforMalverkstad } from "@/lib/malverkstan.functions";
import { ArrowRight, CheckCircle2 } from "lucide-react";

/** Sista momentet: målen gruppen formulerat förs över till Planera verksamheten. */
export function OverforMalen({
  session,
  enhetNamn,
  malen,
}: {
  session: Planeringssession;
  enhetNamn: string;
  malen: Planeringsforslag[];
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const overforFn = useServerFn(overforMalverkstad);
  const [bekrafta, setBekrafta] = useState(false);
  const [busy, setBusy] = useState(false);
  const kvar = malen.filter((m) => !m.overford_mal_id);
  const redanOverford = session.status === "overford";

  const overfor = async () => {
    setBusy(true);
    try {
      for (const m of kvar) if (m.beslut !== "beslutad") await uppdateraForslag(m.id, { beslut: "beslutad" });
      const res = await overforFn({ data: { sessionId: session.id } });
      qc.invalidateQueries({ queryKey: ["malverkstan-forslag", session.id] });
      qc.invalidateQueries({ queryKey: ["malverkstan-session", session.id] });
      qc.invalidateQueries({ queryKey: ["mal-lista"] });
      setBekrafta(false);
      toast.success(res.antal === 1 ? "1 mål är överfört" : `${res.antal} mål är överförda`);
      navigate({ to: "/mal" });
    } catch (e) {
      toast.error("Överföringen gick inte igenom", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  if (redanOverford && kvar.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-status-green/40 bg-status-green-bg p-4 font-sans font-bold text-status-green">
        <CheckCircle2 className="h-4 w-4" />
        Målen är överförda till Planera verksamheten.
      </div>
    );
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-red/30 bg-card p-5">
      <div className="max-w-2xl">
        <div className="font-sans text-lg font-bold">Klara? För över målen</div>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Målen flyttas över till Planera verksamheten på {enhetNamn} för {session.ar}, med nyckeltal,
          aktiviteter och ansvariga precis som ni registrerat dem.
        </p>
      </div>
      <Button size="lg" disabled={kvar.length === 0} onClick={() => setBekrafta(true)}>
        <ArrowRight className="mr-1.5 h-4 w-4" />
        För över {kvar.length} mål till Planera verksamheten
      </Button>

      <AlertDialog open={bekrafta} onOpenChange={setBekrafta}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>För över målen?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>Följande mål skapas som utkast på {enhetNamn} för {session.ar}:</p>
                <ul className="list-disc space-y-1 pl-5 text-foreground">
                  {kvar.map((m) => (
                    <li key={m.id}>{m.titel}</li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); overfor(); }} disabled={busy}>
              {busy ? "För över…" : "Ja, för över"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
