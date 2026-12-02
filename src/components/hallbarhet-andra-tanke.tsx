import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Leaf, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { foreslaHallbarhetsbidrag } from "@/lib/hallbarhetsbidrag.functions";
import type { BidragResult, BidragUtkast } from "@/lib/hallbarhetsbidrag";

type Props = { malId?: string; enhetId?: string; delomradeId?: string | null; utkast?: BidragUtkast; onNej: () => void; onJa: (result: BidragResult | null) => void };
export function HallbarhetAndraTanke({ onNej, onJa, ...input }: Props) {
  const foresla = useServerFn(foreslaHallbarhetsbidrag);
  const [busy, setBusy] = useState(true);
  const [result, setResult] = useState<BidragResult | null>(null);
  const [fel, setFel] = useState("");
  const key = JSON.stringify(input);
  const aktuell = useRef(key);
  aktuell.current = key;
  const startad = useRef(false);
  const monterad = useRef(true);
  const resultatNyckel = useRef("");
  async function hamta() {
    const start = key;
    setBusy(true); setFel(""); setResult(null);
    try {
      const svar = await foresla({ data: { ...input, perspektiv: true } });
      if (monterad.current && aktuell.current === start) { setResult(svar); resultatNyckel.current = start; }
    } catch (error) {
      if (monterad.current && aktuell.current === start) setFel(error instanceof Error ? error.message : "Utlåtandet kunde inte hämtas. Du bestämmer fortfarande själv.");
    } finally { if (monterad.current) setBusy(false); }
  }
  useEffect(() => {
    monterad.current = true;
    if (!startad.current) { startad.current = true; void hamta(); }
    return () => { monterad.current = false; };
  }, []);
  const giltigt = resultatNyckel.current === key;
  return <div className="space-y-3 border-l-2 border-status-green pl-4" aria-label="En andra tanke om hållbarhet" aria-live="polite">
    <h4 className="flex items-center gap-2 text-sm font-semibold"><Leaf className="h-4 w-4 text-status-green" />En andra tanke från Rodret</h4>
    {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />Rodret prövar hållbarhetsperspektiven…</p>}
    {fel && <p role="alert" className="text-sm text-destructive">{fel}</p>}
    {!busy && result && giltigt && <><p className="whitespace-pre-line text-sm leading-relaxed">{result.forklaring}</p>{result.forslag && <p className="whitespace-pre-line text-sm text-muted-foreground">{result.forslag}</p>}</>}
    {!busy && !fel && !giltigt && <p className="text-sm text-muted-foreground">Målets underlag har ändrats. Be om ett nytt utlåtande.</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onNej}>Behåll Nej</Button>
      <Button type="button" size="sm" disabled={busy} onClick={() => onJa(giltigt ? result : null)}>Ändra till Ja</Button>
      {!busy && !fel && !giltigt && <Button type="button" size="sm" variant="ghost" onClick={hamta}>Nytt utlåtande</Button>}
    </div>
  </div>;
}