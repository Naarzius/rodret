import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Compass, Loader2, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { foreslaMalformuleringar, lasSparadeMalformuleringar } from "@/lib/malformuleringsforslag.functions";
import { malforslagTillText, sparatMalforslag, type MalforslagResult } from "@/lib/malformuleringsforslag";

export function Malformuleringsforslag({
  sessionId,
  affarsmalId,
  titel = "",
  beskrivning = "",
  sparadeUtkast = [],
  affarsmal = [],
  onValj,
}: {
  sessionId: string;
  affarsmalId?: string;
  titel?: string;
  beskrivning?: string;
  sparadeUtkast?: ({ malforslagId?: string } | null)[];
  affarsmal?: { id: string; titel: string; malomrade: string }[];
  onValj: (f: { id?: string; titel: string; beskrivning: string; affarsmalId: string }) => void;
}) {
  const call = useServerFn(foreslaMalformuleringar);
  const las = useServerFn(lasSparadeMalformuleringar);
  const qc = useQueryClient();
  const sparade = useQuery({ queryKey: ["sparade-malformuleringar", sessionId], queryFn: () => las({ data: { sessionId } }), enabled: !affarsmalId });
  const [busy, setBusy] = useState(false);
  const [lokaltResultat, setResultat] = useState<MalforslagResult | null>(null);
  const resultat = lokaltResultat ?? (!affarsmalId ? sparade.data : null);
  const [dolt, setDolt] = useState(false);
  const [fel, setFel] = useState("");
  const [ansvar, setAnsvar] = useState(false);
  const hamta = async () => {
    if (!affarsmalId && resultat?.forslag.length && !window.confirm("Ta fram en ny förslagslista? Den nuvarande listan ersätts om Rodret kan ge nya förslag. Era sparade mål påverkas inte.")) return;
    setBusy(true);
    setFel("");
    setDolt(false);
    setAnsvar(false);
    try {
      const nytt = await call({ data: { sessionId, affarsmalId, titel, beskrivning } });
      if (!affarsmalId && !nytt.forslag.length && resultat?.forslag.length) {
        setFel(nytt.komplettering || "Rodret kunde inte ta fram nya förslag. Den tidigare listan finns kvar.");
        return;
      }
      setResultat(nytt);
      if (!affarsmalId && nytt.forslag.length) await qc.invalidateQueries({ queryKey: ["sparade-malformuleringar", sessionId] });
    } catch (e) {
      setFel(
        e instanceof Error ? e.message : "Förslagen kunde inte hämtas. Ert arbete är oförändrat.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      {!affarsmalId && (
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Vill ni ha hjälp att komma igång? Rodret tar fram förslag på verksamhetsmål utifrån
          fokusområdena ni har arbetat fram, med koppling till affärsmålen. Ni väljer vilka
          förslag ni vill gå vidare med och bearbetar dem innan ni sparar.
        </p>
      )}
      <Button type="button" variant={affarsmalId ? "outline" : "default"} size={affarsmalId ? "sm" : "lg"} className={affarsmalId ? undefined : "bg-brand-teal text-primary-foreground hover:bg-brand-teal/90"} disabled={busy || (!affarsmalId && sparade.isLoading)} onClick={hamta}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" />
        ) : (
          <Compass className="mr-2 h-4 w-4" />
        )}
        {busy
          ? "Rodret läser ert underlag…"
          : !affarsmalId && resultat?.forslag.length ? "Ta fram nya förslag" : titel.trim()
            ? "Hjälp oss formulera målet"
            : "Hjälp oss formulera mål"}
      </Button>
      {dolt && resultat && <Button type="button" variant="ghost" size="sm" onClick={() => setDolt(false)}>Visa målförslagen</Button>}
      {sparade.isError && !affarsmalId && <p role="alert" className="text-sm">Förslagslistan kunde inte läsas. <Button variant="ghost" size="sm" onClick={() => sparade.refetch()}>Försök igen</Button></p>}
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          Tar fram förslag utifrån ert resonemang och de styrande dokumenten.
        </p>
      )}
      {fel && (
        <p role="alert" className="rounded-md border border-border bg-muted p-3 text-sm">
          {fel}
        </p>
      )}
      {resultat && !dolt && (
        <div className="space-y-4 border-y border-border py-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-sans font-bold">Förslag att ta ställning till</h4>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Stäng målförslagen"
              onClick={() => setDolt(true)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Förslagen bygger på ert underlag. Ni som chef och grupp ansvarar för att välja relevanta
            mål och bearbeta formuleringarna så att ni kan stå bakom dem. Ni prioriterar själva.
            Inget sparas när ni väljer ett förslag.
          </p>
          {resultat.komplettering && (
            <p role="status" className="text-sm font-medium">
              {resultat.komplettering}
            </p>
          )}
          {resultat.forslag.length > 0 && (
            <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm font-medium">
              <Checkbox
                checked={ansvar}
                onCheckedChange={(v) => setAnsvar(v === true)}
                className="mt-0.5"
              />
              <span>Vi tar ansvar för målvalet och bearbetar formuleringen innan vi sparar.</span>
            </label>
          )}
          <div className="grid gap-5">
            {resultat.forslag.map((f, i) => {
              const id = "id" in f && typeof f.id === "string" ? f.id : undefined;
              const sparat = id ? sparatMalforslag(id, sparadeUtkast) : false;
              const koppling = affarsmal.find((a) => a.id === f.affarsmal_id);
              return (
              <article
                key={i}
                className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm"
              >
                <header className="flex items-start gap-3 border-b border-border bg-muted/40 px-5 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Förslag {i + 1}</p>
                    <h5 className="break-words font-sans text-lg font-bold leading-snug">{f.titel}</h5>
                    {sparat && <p className="mt-1 text-sm font-semibold text-status-green">Sparat i verkstaden</p>}
                  </div>
                </header>
                <div className="space-y-5 px-5 py-5">
                  {koppling && (
                    <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
                      <dt className="font-semibold text-muted-foreground">Målområde</dt>
                      <dd className="break-words">{koppling.malomrade}</dd>
                      <dt className="font-semibold text-muted-foreground">Affärsmål</dt>
                      <dd className="break-words">{koppling.titel}</dd>
                    </dl>
                  )}
                  <section className="rounded-lg border-l-4 border-primary bg-primary/5 px-4 py-3">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Målformulering</p>
                    <p className="whitespace-pre-wrap break-words text-base font-medium leading-relaxed">{f.malformulering}</p>
                  </section>
                  {f.beskrivning && (
                    <section>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Beskrivning</p>
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{f.beskrivning}</p>
                    </section>
                  )}
                  {f.underlag.length > 0 && (
                    <details className="group rounded-lg border border-border">
                      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold">
                        Bygger på ert underlag ({f.underlag.length}) <span className="font-normal text-muted-foreground">– visa</span>
                      </summary>
                      <ul className="space-y-3 border-t border-border px-4 py-3">
                        {f.underlag.map((u, j) => (
                          <li key={j} className="text-sm">
                            <p className="font-medium">{u.namn}</p>
                            <blockquote className="mt-0.5 whitespace-pre-wrap break-words border-l-2 border-border pl-3 italic text-muted-foreground">
                              ”{u.text}”
                            </blockquote>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3">
                  {!ansvar && !sparat ? (
                    <p className="text-xs text-muted-foreground">Kryssa i rutan ovan för att kunna välja ett förslag.</p>
                  ) : <span />}
                  <Button
                    type="button"
                    disabled={!ansvar || sparat}
                    onClick={() => {
                      onValj({
                        id,
                        titel: f.titel,
                        beskrivning: malforslagTillText(f),
                        affarsmalId: f.affarsmal_id,
                      });
                    }}
                  >
                    <ArrowRight className="mr-2 h-4 w-4" /> {sparat ? "Sparat i verkstaden" : "Välj och bearbeta"}
                  </Button>
                </footer>
              </article>
            ); })}
          </div>
        </div>
      )}
    </div>
  );
}
