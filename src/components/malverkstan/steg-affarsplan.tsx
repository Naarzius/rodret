import { rikTextTillPlain } from "@/lib/rik-text";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

import { StegIntro } from "@/components/malverkstan/steg-intro";
import { FokusmalNotis, RadighetsNotis } from "@/components/hallbarhet/ansvar-ruta";
import { AffarsmalKort } from "@/components/malverkstan/affarsmal-kort";
import { fetchAffarsplanForAr, fetchTolkningar, type Planeringstolkning } from "@/lib/malverkstan";
import { fetchDokumentForAr, skapaSignatarUrl } from "@/lib/systemdokument";
import { FileText, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function StegAffarsplan({
  sessionId,
  ar,
  kanRedigera,
  onSkapaForslag,
  maxAffarsmal,
  enhetId,
}: {
  sessionId: string;
  ar: number;
  kanRedigera: boolean;
  maxAffarsmal: number;
  enhetId: string;
  onSkapaForslag: (affarsplansmalId: string, malomradeId: string | null) => void;
}) {
  const plan = useQuery({
    queryKey: ["malverkstan-affarsplan", ar],
    queryFn: () => fetchAffarsplanForAr(ar),
  });
  const tolkningar = useQuery({
    queryKey: ["malverkstan-tolkningar", sessionId],
    queryFn: () => fetchTolkningar(sessionId),
  });
  const dokument = useQuery({
    queryKey: ["systemdokument-ar", "affarsplan", ar],
    queryFn: () => fetchDokumentForAr("affarsplan", ar),
  });

  const [valtOmrade, setValtOmrade] = useState<string | null>(null);

  const byAffars = useMemo(() => {
    const m = new Map<string, Planeringstolkning>();
    for (const t of tolkningar.data ?? []) m.set(t.affarsplansmal_id, t);
    return m;
  }, [tolkningar.data]);

  const omraden = plan.data?.omraden ?? [];
  const alla = plan.data?.mal ?? [];
  const aktivtOmrade = valtOmrade ?? omraden[0]?.id ?? null;
  const omrade = omraden.find((o) => o.id === aktivtOmrade) ?? null;
  const malIOmrade = alla.filter((m) => m.malomrade_id === aktivtOmrade);

  const genomgangna = alla.filter((m) => byAffars.get(m.id)?.paverkan).length;
  // Antal affärsmål ni valt att faktiskt arbeta vidare med.
  const valda = alla.filter((m) => {
    const p = byAffars.get(m.id)?.paverkan;
    return p === "mycket" || p === "nagot";
  }).length;
  // Mjuk vägledning: inget tak, men en reflektion när ni sprider er brett.
  const rekommenderat = maxAffarsmal > 0 ? maxAffarsmal : 5;
  const forManga = valda > rekommenderat;
  const bortvalda = alla.filter((m) => byAffars.get(m.id)?.paverkan === "inte_alls").length;
  const mangaBortvalda = alla.length > 0 && bortvalda >= Math.ceil(alla.length * 0.6);

  const oppnaDokument = async () => {
    if (!dokument.data) return;
    try {
      const url = await skapaSignatarUrl(dokument.data.fil_path);
      window.open(url, "_blank", "noopener");
    } catch (e) {
      toast.error("Kunde inte öppna affärsplanen", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  return (
    <div>
      <StegIntro steg={5} />
      <div className="mb-5 grid gap-3 md:grid-cols-2">
        <FokusmalNotis />
        <RadighetsNotis enhetId={enhetId} />
      </div>
      <div className="mb-6 rounded-2xl border border-border bg-muted/30 p-6 sm:p-8">
        <h3 className="font-sans text-lg font-bold leading-tight">Gör så här</h3>
        <p className="mt-3 max-w-2xl font-serif text-base leading-relaxed sm:text-lg">
          Ta ett målområde i taget. För varje affärsmål svarar ni på två saker:
        </p>
        <ol className="mt-3 max-w-2xl list-decimal space-y-1.5 pl-5 font-serif text-base leading-relaxed">
          <li>Påverkar vi det här målet, direkt, indirekt eller inte alls?</li>
          <li>På vilket sätt påverkar vi det? Tänk in hållbarheten i svaret.</li>
        </ol>
        <p className="mt-3 max-w-2xl font-serif text-base leading-relaxed text-muted-foreground">
          Det ni skriver följer med som underlag när ni sätter era egna mål i Registrera verksamhetsmål.
        </p>

        {dokument.data && (
          <Button variant="outline" size="sm" className="mt-5" onClick={oppnaDokument}>
            <FileText className="mr-1.5 h-4 w-4" />
            Öppna Organisationen:s affärsplan
          </Button>
        )}
      </div>



      {plan.data?.fallback && plan.data.arVisas && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="font-serif text-sm text-muted-foreground">
            Affärsmålen visas från {plan.data.arVisas}. Affärsplanen för {ar} är inte inlagd i
            Rodret ännu.
          </p>
        </div>
      )}

      {forManga && (
        <div className="mb-4 rounded-lg border border-brand-red/40 bg-brand-red/5 p-3 font-serif text-sm">
          Ni har valt {valda} affärsmål. Det är fler än de {rekommenderat} jag brukar rekommendera.
          Inget hindrar er, men fundera på vilka ni verkligen kan påverka i år.
        </div>
      )}

      {mangaBortvalda && (
        <div className="mb-4 rounded-lg border border-border bg-muted/40 p-3 font-serif text-sm">
          Ni har svarat "Vi påverkar inte alls" på {bortvalda} av {alla.length} affärsmål. Inget hindrar er, men
          gå gärna tillbaka till de två eller tre ni tvekade mest om och fråga er om ni bidrar
          indirekt.
        </div>
      )}




      {plan.isLoading && <p className="font-serif text-muted-foreground">Hämtar affärsplanen…</p>}

      {!plan.isLoading && alla.length === 0 && (
        <p className="font-serif text-muted-foreground">
          Det finns inga affärsmål inlagda i Rodret ännu. Lägg in affärsplanen först, så kan ni gå
          igenom den här.
        </p>
      )}

      {alla.length > 0 && (
        <>
          <p className="mb-3 font-hand text-sm text-muted-foreground">
            Ni har svarat på {genomgangna} av {alla.length} affärsmål
            {valda > 0 && ` och valt ${valda} att arbeta vidare med`}.
          </p>

          <div className="mb-5 grid gap-3 sm:grid-cols-3">

            {omraden.map((o) => {
              const iOmradet = alla.filter((m) => m.malomrade_id === o.id);
              const klara = iOmradet.filter((m) => byAffars.get(m.id)?.paverkan).length;
              const aktiv = o.id === aktivtOmrade;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setValtOmrade(o.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border-2 px-5 py-4 text-left font-sans text-base font-bold shadow-sm transition-all",
                    aktiv
                      ? "border-transparent text-white shadow-md"
                      : "border-border bg-white hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md",
                  )}
                  style={aktiv ? { backgroundColor: o.farg ?? "#c8102e" } : undefined}
                >
                  {!aktiv && (
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: o.farg ?? "#c8102e" }}
                    />
                  )}
                  <span className="flex-1">{o.titel}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-sm font-semibold",
                      aktiv ? "bg-white/20" : "bg-muted",
                    )}
                  >
                    {klara}/{iOmradet.length}
                  </span>
                </button>
              );
            })}
          </div>



          {omrade && (
            <div
              className="mb-4 rounded-lg border-l-4 bg-muted/40 p-4"
              style={{ borderLeftColor: omrade.farg ?? "#c8102e" }}
            >
              <div className="font-hand text-sm text-muted-foreground">
                Målområde från affärsplanen
              </div>
              <div className="font-sans text-base font-bold">{omrade.titel}</div>
              {omrade.beskrivning && (
                <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">
                  {rikTextTillPlain(omrade.beskrivning)}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            {malIOmrade.map((a, i) => (
              <AffarsmalKort
                key={a.id}
                sessionId={sessionId}
                nummer={i + 1}
                affarsmal={a}
                farg={omrade?.farg ?? "#c8102e"}
                tolkning={byAffars.get(a.id) ?? null}
                kanRedigera={kanRedigera}
                enhetId={enhetId}
                onSkapaForslag={() => onSkapaForslag(a.id, aktivtOmrade)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
