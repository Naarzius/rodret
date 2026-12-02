import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Scale, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bedomRiskMedAi } from "@/lib/riskbedomning.functions";
import { avvikerFranAi, type Riskbedomning } from "@/lib/riskbedomning";
import { KONSEKVENS_SKALA, SANNOLIKHET_SKALA } from "@/lib/internkontroll";
import { rikTextTillPlain } from "@/lib/rik-text";
import { RISK_UNDERLAG_TEXT, riskTillrackligtBeskriven } from "@/lib/riskunderlag";

type Props = {
  enhetId: string;
  risk: { titel: string; riskomrade: string; beskrivning: string; orsak: string; konsekvens: string };
  sannolikhet: number | null;
  konsekvens: number | null;
  bedomning: Riskbedomning | null;
  onBedomning: (b: Riskbedomning) => void;
};

export function RiskAndraBedomning({ enhetId, risk, sannolikhet, konsekvens, bedomning, onBedomning }: Props) {
  const hamta = useServerFn(bedomRiskMedAi);
  const [laddar, setLaddar] = useState(false);
  const [fel, setFel] = useState<string | null>(null);

  async function kor() {
    setLaddar(true);
    setFel(null);
    try {
      const b = await hamta({ data: {
        enhetId, titel: risk.titel, riskomrade: risk.riskomrade || undefined,
        beskrivning: rikTextTillPlain(risk.beskrivning), orsak: rikTextTillPlain(risk.orsak), konsekvens: rikTextTillPlain(risk.konsekvens),
        sannolikhet: null, konsekvensVarde: null,
      } });
      onBedomning(b);
    } catch (e) {
      setFel(e instanceof Error ? e.message : "Bedömningen kunde inte tas fram.");
    } finally {
      setLaddar(false);
    }
  }

  const beskriven = riskTillrackligtBeskriven({ titel: risk.titel, beskrivning: rikTextTillPlain(risk.beskrivning), orsak: rikTextTillPlain(risk.orsak), konsekvens: rikTextTillPlain(risk.konsekvens) });
  const avviker = bedomning ? avvikerFranAi(sannolikhet, konsekvens, bedomning.sannolikhet, bedomning.konsekvens) : false;

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Scale className="mt-0.5 h-5 w-5 text-brand-teal" />
          <div>
            <div className="font-semibold">Rodrets andra bedömning</div>
            <p className="text-xs text-muted-foreground">Rodret läser hur ni beskrivit risken och bedömer den utifrån Organisationen:s skala. Ni bestämmer själva vilket betyg som gäller.</p>
          </div>
        </div>
        <Button size="sm" variant="outline" disabled={laddar || !enhetId || !beskriven} onClick={() => void kor()}>
          {laddar ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Bedömer…</> : bedomning ? "Bedöm igen" : "Låt Rodret bedöma"}
        </Button>
      </div>
      {!beskriven && <p className="mt-3 rounded-md bg-muted p-2 text-sm">{RISK_UNDERLAG_TEXT}</p>}
      {fel && <p className="mt-3 rounded-md bg-muted p-2 text-sm">{fel}</p>}
      {bedomning && beskriven && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-muted px-3 py-1">Sannolikhet <b>{bedomning.sannolikhet}</b> {SANNOLIKHET_SKALA[bedomning.sannolikhet]?.namn}</span>
            <span className="rounded-full bg-muted px-3 py-1">Konsekvens <b>{bedomning.konsekvens}</b> {KONSEKVENS_SKALA[bedomning.konsekvens]?.namn}</span>
            <span className="rounded-full bg-muted px-3 py-1">Riskvärde <b>{bedomning.sannolikhet * bedomning.konsekvens}</b></span>
          </div>
          <p className="text-sm text-muted-foreground">{bedomning.motivering}</p>
          {avviker && (
            <div className="flex items-start gap-2 rounded-md border border-org-yellow/60 bg-org-yellow/10 p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Rodret bedömer risken tydligt högre eller annorlunda än ni. Fundera en gång till. Behåller ni ert betyg får internkontrollansvarig stämma av bedömningen.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
