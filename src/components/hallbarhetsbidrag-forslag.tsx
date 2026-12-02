import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Leaf, LoaderCircle, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { foreslaHallbarhetsbidrag } from "@/lib/hallbarhetsbidrag.functions";
import type { BidragResult, BidragUtkast } from "@/lib/hallbarhetsbidrag";

type Props = { omradeId: string; malId?: string; enhetId?: string; delomradeId?: string | null; utkast?: BidragUtkast; onVal: (text: string) => void };
export function HallbarhetsbidragForslag({ onVal, ...input }: Props) {
  const foresla = useServerFn(foreslaHallbarhetsbidrag);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BidragResult | null>(null);
  const [fel, setFel] = useState("");
  const key = JSON.stringify(input);
  const aktuell = useRef(key);
  aktuell.current = key;
  useEffect(() => { setResult(null); setFel(""); }, [key]);
  async function hamta() {
    const start = key;
    setBusy(true); setResult(null); setFel("");
    try {
      const r = await foresla({ data: input });
      if (aktuell.current === start) setResult(r);
    } catch (error) {
      if (aktuell.current === start) setFel(error instanceof Error ? error.message : "AI-stödet kunde inte svara. Din text är oförändrad.");
    } finally { setBusy(false); }
  }
  return <div className="space-y-2">
    <Button type="button" size="sm" variant="outline" disabled={busy || !input.omradeId || (!input.malId && !input.enhetId)} onClick={hamta}>
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Leaf className="h-4 w-4" />}
      {busy ? "Rodret tänker…" : "Föreslå hur målet bidrar"}
    </Button>
    <div aria-live="polite" className="space-y-2">
      {fel && <p role="alert" className="text-sm text-destructive">{fel}</p>}
      {result && <div className="space-y-3 border-l-2 border-status-green bg-muted/30 p-3">
        {result.forslag && <><p className="text-xs font-semibold text-muted-foreground">Förslag från Rodret</p><p className="whitespace-pre-line text-sm leading-relaxed">{result.forslag}</p></>}
        {result.forklaring && <p className="text-sm text-muted-foreground">{result.forklaring}</p>}
        <div className="flex flex-wrap gap-2">
          {result.forslag && <Button size="sm" type="button" onClick={() => { onVal(result.forslag); setResult(null); }}><Check className="h-4 w-4" />Använd förslaget</Button>}
          <Button size="sm" type="button" variant="ghost" onClick={() => setResult(null)}><X className="h-4 w-4" />Avbryt</Button>
        </div>
      </div>}
    </div>
  </div>;
}