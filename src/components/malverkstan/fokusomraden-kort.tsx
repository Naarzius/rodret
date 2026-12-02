import { rikTextTillPlain } from "@/lib/rik-text";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  uppdateraSession, FOKUS_KATEGORIER, fokusKategori,
  type Planeringssession, type Fokusomrade,
} from "@/lib/malverkstan";
import { aiFokusomraden } from "@/lib/survey.functions";
import { exporteraFokusPdf, exporteraFokusWord } from "@/lib/fokus-export";
import { Download, FileText, RefreshCw, X, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

/** Visar fokusområdena i tre rutor. Kompakt läge används bredvid målformuläret. */
export function FokusRutor({
  fokus,
  kompakt = false,
  onTaBort,
  onVisaUnderlag,
}: {
  fokus: Fokusomrade[];
  kompakt?: boolean;
  onTaBort?: (f: Fokusomrade) => void;
  onVisaUnderlag?: (f: Fokusomrade) => void;
}) {
  return (
    <div className={cn("grid gap-4", !kompakt && "lg:grid-cols-3")}>
      {FOKUS_KATEGORIER.map((k) => {
        const lista = fokus.filter((f) => fokusKategori(f) === k.key);
        return (
          <div key={k.key} className="flex flex-col rounded-xl border border-border bg-card">
            <div className="border-b border-border bg-muted/40 px-4 py-3">
              <div className="font-sans text-base font-bold text-brand-red">{k.titel}</div>
              <div className="font-sans text-xs text-muted-foreground">{k.undertitel}</div>
            </div>
            <ol className="flex-1 space-y-3 p-4">
              {lista.length === 0 && (
                <li className="font-sans text-sm text-muted-foreground">Inga fokusområden här.</li>
              )}
              {lista.map((f, i) => (
                <li key={f.titel + i} className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-red font-sans text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <div className={onTaBort ? "pr-6" : undefined}>
                    <div className="font-sans text-sm font-bold">{f.titel}</div>
                    <p className="mt-0.5 font-sans text-sm leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">Varför: </span>
                      {rikTextTillPlain(f.beskrivning)}
                    </p>
                    {onVisaUnderlag && (
                      <Button variant="link" size="sm" className="mt-2 h-auto whitespace-normal p-0 text-left" onClick={() => onVisaUnderlag(f)} aria-label={`Visa underlaget för ${f.titel}`}>
                        <BookOpen className="mr-1.5 h-3.5 w-3.5 shrink-0" /> Visa underlaget
                      </Button>
                    )}
                  </div>
                  {onTaBort && (
                    <button
                      type="button"
                      aria-label="Ta bort fokusområdet"
                      onClick={() => onTaBort(f)}
                      className="absolute right-0 top-0 rounded p-1 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}

/** Rodret sammanfattar dagen i fokusområden, tas fram automatiskt när man kommer in. */
export function FokusomradenKort({
  session,
  enhetNamn,
  kanRedigera,
  forflyttning,
  affarsmal,
  redo,
  onVisaUnderlag,
}: {
  session: Planeringssession;
  enhetNamn: string;
  kanRedigera: boolean;
  forflyttning: string[];
  affarsmal: { titel: string; paverkan: string; svar: string }[];
  redo: boolean;
  onVisaUnderlag?: (f: Fokusomrade) => void;
}) {
  const qc = useQueryClient();
  const fn = useServerFn(aiFokusomraden);
  const [busy, setBusy] = useState(false);
  const fokus = session.fokusomraden ?? [];
  const startat = useRef(false);

  const spara = async (lista: Fokusomrade[]) => {
    await uppdateraSession(session.id, { fokusomraden: lista });
    qc.invalidateQueries({ queryKey: ["malverkstan-session", session.id] });
  };

  const taFram = async () => {
    setBusy(true);
    try {
      const res = await fn({
        data: {
          enhetNamn,
          nulage: session.nulage_text,
          onskat: session.onskat_lage,
          forflyttning: forflyttning.slice(0, 40),
          affarsmal: affarsmal.slice(0, 30),
          hyresgaster: (session.hyresgast_fokus ?? []).slice(0, 10),
        },
      });
      await spara(res.fokus);
    } catch (e) {
      toast.error("Det gick inte att ta fram fokusområden", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const harUnderlag = Boolean(
    session.nulage_text || session.onskat_lage || forflyttning.length || affarsmal.length,
  );

  // Hyresgästpunkter valda efter att fokusområdena togs fram → ta fram på nytt så de kommer med.
  const saknarHyresgaster =
    (session.hyresgast_fokus ?? []).length > 0 &&
    fokus.length > 0 &&
    !fokus.some((f) => fokusKategori(f) === "hyresgaster");

  useEffect(() => {
    if (startat.current || !redo || !kanRedigera || !harUnderlag) return;
    if (fokus.length > 0 && !saknarHyresgaster) return;
    startat.current = true;
    void taFram();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [redo, kanRedigera, fokus.length, harUnderlag, saknarHyresgaster]);

  const underlag = { enhetNamn, titel: session.titel, ar: session.ar, fokus };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-sans text-2xl font-bold text-brand-red">Era fokusområden</h3>
          <p className="mt-1 max-w-2xl font-sans text-sm text-muted-foreground">
            Utifrån allt ni arbetat fram idag. Ta med er dem när ni sätter målen.
          </p>
        </div>
        {fokus.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => exporteraFokusWord(underlag)}>
              <FileText className="mr-1.5 h-4 w-4" /> Word
            </Button>
            <Button variant="outline" size="sm" onClick={() => exporteraFokusPdf(underlag)}>
              <Download className="mr-1.5 h-4 w-4" /> PDF
            </Button>
          </div>
        )}
      </div>

      {busy && fokus.length === 0 && (
        <p className="rounded-xl border border-border bg-muted/25 p-5 font-sans text-sm text-muted-foreground">
          Rodret läser dagens underlag och tar fram era fokusområden…
        </p>
      )}

      {!busy && fokus.length === 0 && (
        <p className="rounded-xl border border-border bg-muted/25 p-5 font-sans text-sm text-muted-foreground">
          {harUnderlag
            ? "Inga fokusområden ännu."
            : "Det finns inget underlag än. Gå igenom de tidigare stegen först."}
          {kanRedigera && harUnderlag && (
            <Button variant="link" className="ml-1 h-auto p-0" onClick={taFram}>Ta fram nu</Button>
          )}
        </p>
      )}

      {fokus.length > 0 && (
        <FokusRutor
          fokus={fokus}
          onVisaUnderlag={onVisaUnderlag}
          onTaBort={kanRedigera ? (f) => spara(fokus.filter((x) => x !== f)) : undefined}
        />
      )}

      {fokus.length > 0 && kanRedigera && (
        <Button variant="ghost" size="sm" onClick={taFram} disabled={busy} className="text-muted-foreground">
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          {busy ? "Rodret läser om underlaget…" : "Ta fram på nytt"}
        </Button>
      )}

      {fokus.length > 0 && (
        <>
        <h3 className="pt-4 font-sans text-2xl font-bold text-brand-red">Dags att registrera era verksamhetsmål</h3>
        <div className="rounded-lg border-l-2 border-brand-red bg-muted/30 px-4 py-3 font-sans text-sm leading-relaxed">
          <ol className="list-decimal space-y-0.5 pl-5 text-muted-foreground">
            <li>Utgå från fokusområdena och registrera era verksamhetsmål med <span className="font-semibold text-foreground">Registrera nytt mål</span> här nedanför. Där anger ni allt: målet, nyckeltal, aktiviteter och ansvariga. Fokusområdena syns bredvid formuläret medan ni skriver.</li>
            <li>När alla mål är registrerade trycker ni på <span className="font-semibold text-foreground">För över målen till Planera verksamheten</span>, så flyttas de dit.</li>
          </ol>
        </div>
        </>
      )}
    </section>
  );
}
