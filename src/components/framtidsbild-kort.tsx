import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Telescope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Hjalp } from "@/components/hjalp";
import { HJALPTEXTER } from "@/lib/hjalptexter";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { fetchFramtidsbilder, sparaFramtidsbild } from "@/lib/data";
import { usePermissions } from "@/hooks/use-permissions";

export const FRAMTIDSBILD_RUBRIK = "Framtidsbilden (Vår verksamhet 2028)";

/**
 * Enhetens framtidsbild ("Vår verksamhet 2028"), en text per enhet och år.
 * Saknas text för året visas förra årets som utgångspunkt, så att man uppdaterar i stället för att börja om.
 */
export function FramtidsbildKort({
  enhetId,
  enhetNamn,
  ar,
  lasOnly = false,
}: {
  enhetId: string;
  enhetNamn: string;
  ar: number;
  lasOnly?: boolean;
}) {
  const qc = useQueryClient();
  const { kanRedigeraMal } = usePermissions();
  const iar = useQuery({ queryKey: ["framtidsbild", ar], queryFn: () => fetchFramtidsbilder(ar) });
  const ifjol = useQuery({
    queryKey: ["framtidsbild", ar - 1],
    queryFn: () => fetchFramtidsbilder(ar - 1),
  });
  const egen = iar.data?.find((b) => b.enhet_id === enhetId)?.text?.trim() || null;
  const fjol = ifjol.data?.find((b) => b.enhet_id === enhetId)?.text?.trim() || null;
  const visad = egen ?? fjol;
  const farRedigera = !lasOnly && kanRedigeraMal(enhetId);

  const [redigerar, setRedigerar] = useState(false);
  const [oppen, setOppen] = useState(false);
  const [utkast, setUtkast] = useState("");
  const [sparar, setSparar] = useState(false);

  const spara = async () => {
    setSparar(true);
    try {
      await sparaFramtidsbild(enhetId, ar, utkast);
      await qc.invalidateQueries({ queryKey: ["framtidsbild", ar] });
      setRedigerar(false);
      toast.success("Framtidsbilden sparad");
    } catch (e) {
      toast.error("Kunde inte spara framtidsbilden", {
        description: e instanceof Error ? e.message : "",
      });
    } finally {
      setSparar(false);
    }
  };

  if (!visad && !farRedigera) return null;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className={`flex flex-wrap items-center justify-between gap-3 ${oppen || redigerar ? "mb-2" : ""}`}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOppen((v) => !v)}
            aria-expanded={oppen || redigerar}
            className="flex items-center gap-2 text-left"
          >
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${oppen || redigerar ? "" : "-rotate-90"}`} />
            <Telescope className="h-4 w-4 text-brand-red" />
            <h2 className="font-sans text-base font-bold hover:underline">
              {FRAMTIDSBILD_RUBRIK} – {enhetNamn}
            </h2>
          </button>
          <Hjalp text={HJALPTEXTER.framtidsbild} />
        </div>
        {farRedigera && !redigerar && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setUtkast(visad ?? "");
              setRedigerar(true);
            }}
          >
            {egen ? "Uppdatera texten" : fjol ? "Uppdatera förra årets text" : "Skriv framtidsbilden"}
          </Button>
        )}
      </div>

      {!oppen && !redigerar ? null : redigerar ? (
        <div className="space-y-3">
          <RichText
            value={utkast}
            onChange={(e) => setUtkast(e.target.value)}
            placeholder="Hur ser vår verksamhet ut 2028? Vart är vi på väg?"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={spara} disabled={sparar}>
              {sparar ? "Sparar…" : "Spara"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRedigerar(false)}>
              Avbryt
            </Button>
          </div>
        </div>
      ) : visad ? (
        <>
          {!egen && fjol && (
            <p className="mb-2 font-sans text-xs text-muted-foreground">
              Texten från {ar - 1}. Uppdatera den om något har ändrats.
            </p>
          )}
          <RikTextVisning text={visad} className="font-serif text-sm text-foreground/90" />
        </>
      ) : (
        <p className="font-serif text-sm italic text-muted-foreground">
          Beskriv hur er verksamhet ser ut 2028. Målen ni sätter är vägen dit, och texten kan tas med i
          rapporten.
        </p>
      )}
    </section>
  );
}
