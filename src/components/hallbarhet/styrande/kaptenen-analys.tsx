import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { analyseraStyrning, type StyrningsAnalys } from "@/lib/kaptenen-styrning.functions";

export function KaptenenAnalys({ ar, enhetId, scopeLabel }: { ar: number; enhetId: string | null; scopeLabel: string }) {
  const kor = useServerFn(analyseraStyrning);
  const [res, setRes] = useState<StyrningsAnalys | null>(null);
  const [laddar, setLaddar] = useState(false);
  const [fel, setFel] = useState<string | null>(null);

  async function starta() {
    setLaddar(true); setFel(null);
    try { setRes(await kor({ data: { ar, enhet_id: enhetId } })); }
    catch (e) { setFel(e instanceof Error ? e.message : "Något gick fel, försök igen."); }
    finally { setLaddar(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={starta} disabled={laddar}>
          {laddar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Låt Rodret analysera
        </Button>
        <span className="text-sm text-muted-foreground">{scopeLabel}, {ar}</span>
      </div>
      {fel && <p className="text-sm text-destructive">{fel}</p>}
      {res && (
        <Card><CardContent className="space-y-6 p-5">
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm font-medium">
            Det här är ett underlag framtaget av AI utifrån det som finns registrerat i Rodret. Läs det som ett utkast, inte som ett facit.
          </p>
          <p className="font-serif text-base leading-relaxed">{res.samlad_bild}</p>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-2 font-sans text-sm font-bold">Här är ni starkast</h3>
              <ul className="space-y-2 text-sm">
                {res.starkast.map((s, i) => <li key={i}><span className="font-semibold">{s.omrade}.</span> {s.varfor}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 font-sans text-sm font-bold">Här glappar det</h3>
              <ul className="space-y-3 text-sm">
                {res.luckor.map((l, i) => (
                  <li key={i}>
                    <p className="font-semibold">{l.krav}</p>
                    <p className="text-xs text-muted-foreground">{l.dokument}</p>
                    <p className="mt-1">{l.varfor_viktigt}</p>
                    <p className="mt-1 italic">{l.fraga_till_er}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {res.observationer_per_enhet.length > 0 && (
            <div>
              <h3 className="mb-2 font-sans text-sm font-bold">Observationer per enhet</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {res.observationer_per_enhet.map((o, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card p-4 text-sm">
                    <p className="font-sans font-bold">{o.enhet}</p>
                    <p className="mt-1">{o.observation}</p>
                    {o.kopplat_krav && <p className="mt-2 text-xs text-muted-foreground">Kopplat krav: {o.kopplat_krav}</p>}
                    <p className="mt-2 font-medium text-primary">{o.fraga}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {res.fragor_till_ledningen.length > 0 && (
            <div>
              <h3 className="mb-2 font-sans text-sm font-bold">Frågor till ledningen</h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm">{res.fragor_till_ledningen.map((f, i) => <li key={i}>{f}</li>)}</ol>
            </div>
          )}
        </CardContent></Card>
      )}
    </div>
  );
}
