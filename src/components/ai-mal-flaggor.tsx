import { rikTextTillPlain } from "@/lib/rik-text";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Sparkles, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { analyseraMal, type FlaggResultat } from "@/lib/ai-flagga.functions";

/* ── AI-granskning (kollapsad som standard) ────────────────────────────── */

export function AIGranskningPanel({ ar }: { ar: number }) {
  const [open, setOpen] = useState(false);
  const analysera = useServerFn(analyseraMal);
  const [flaggor, setFlaggor] = useState<FlaggResultat | null>(null);
  const [busy, setBusy] = useState(false);

  const kor = async () => {
    setBusy(true);
    try {
      const res = await analysera({ data: { ar } });
      setFlaggor(res.flaggor);
      if (res.flaggor.length === 0) toast.success("Inga flaggor hittades");
    } catch (e) {
      toast.error("AI-granskning misslyckades", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="overflow-hidden border-border/70 border-l-4 border-l-brand-red shadow-sm">
      <CardContent className="p-5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3 font-sans text-base font-bold">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-red/10"><Sparkles className="h-5 w-5 text-brand-red" /></span>
            <span><span className="block">AI-granskning av målen {ar}</span><span className="block font-serif text-sm font-normal text-muted-foreground">Hittar mål som saknar nyckeltal, aktiviteter eller ansvarig</span></span>
            {flaggor && flaggor.length > 0 && (
              <span className="ml-2 rounded-full bg-brand-red/10 px-2 py-0.5 text-xs font-semibold text-brand-red">
                {flaggor.length}
              </span>
            )}
          </div>
          <span className="flex items-center gap-1 text-sm font-semibold text-brand-red">
            {open ? "Dölj" : "Visa"}
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </span>
        </button>
        {open && (
          <div className="mt-4 border-t border-border pt-4">
            <div className="mb-3 flex justify-end">
              <Button size="sm" onClick={kor} disabled={busy}>
                {busy ? "Analyserar…" : "Kör granskning"}
              </Button>
            </div>
            {flaggor && flaggor.length > 0 && (
              <ul className="space-y-2">
                {flaggor.map((f, i) => {
                  const dot =
                    f.niva === "risk"
                      ? "bg-brand-red"
                      : f.niva === "varning"
                        ? "bg-amber-500"
                        : "bg-muted-foreground/40";
                  return (
                    <li
                      key={i}
                      className="flex items-start gap-3 rounded-md border border-border bg-background p-3"
                    >
                      <span className={"mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full " + dot} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link
                            to="/mal/$malId"
                            params={{ malId: f.mal_id }}
                            className="truncate font-sans text-sm font-semibold hover:underline"
                          >
                            {f.titel}
                          </Link>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {f.omrade}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {f.enhet_namn ?? "—"} ·{" "}
                          <AlertTriangle className="mr-1 inline h-3 w-3" />
                          {rikTextTillPlain(f.motivering)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

