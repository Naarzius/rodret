import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RikTextVisning } from "@/components/rik-text";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import { fetchForslag, skapaForslag, taBortForslag, uppdateraSession } from "@/lib/malverkstan";
import { rikTextTillPlain } from "@/lib/rik-text";
import {
  aiForflyttningsforslag,
  type ForflyttningsForslag,
} from "@/lib/ai-forflyttning.functions";
import { ArrowRight, Check, ChevronDown, Compass, Lightbulb, MapPin, Plus, Sparkles, Trash2 } from "lucide-react";

const TIDSHORISONT: Record<ForflyttningsForslag["tidshorisont"], string> = {
  snabbt: "Snabbt att komma igång",
  termin: "Några månader",
  langsiktigt: "Långsiktigt",
};

/**
 * Nuläget och önskat läge sida vid sida. Skillnaden däremellan är
 * förflyttningen, och här får teamet konkreta förslag på vad som
 * faktiskt behöver göras för att ta sig dit.
 */
export function StegForflyttning({
  sessionId,
  enhetNamn,
  nulageText,
  onskatLage,
  kanRedigera,
  userId,
  anvandarNamn,
  slutarViGora,
}: {
  sessionId: string;
  enhetNamn: string;
  nulageText: string | null;
  onskatLage: string | null;
  kanRedigera: boolean;
  userId: string | null;
  anvandarNamn: string;
  slutarViGora: string | null;
}) {
  const qc = useQueryClient();
  const [genererar, setGenererar] = useState(false);
  const [sammanfattning, setSammanfattning] = useState<string | null>(null);
  const [forslag, setForslag] = useState<ForflyttningsForslag[]>([]);
  const [tillagda, setTillagda] = useState<string[]>([]);
  const [egenTitel, setEgenTitel] = useState("");
  const [egenVarfor, setEgenVarfor] = useState("");
  const [egenForstaSteg, setEgenForstaSteg] = useState("");
  const [sparar, setSparar] = useState(false);
  const [egnaTillagda, setEgnaTillagda] = useState<string[]>([]);
  const [egenOppen, setEgenOppen] = useState(false);
  const [slutar, setSlutar] = useState(slutarViGora ?? "");
  const [sparSlutar, setSparSlutar] = useState(false);
  const forslagQ = useQuery({
    queryKey: ["malverkstan-forslag", sessionId],
    queryFn: () => fetchForslag(sessionId),
  });
  /** Sparade aktiviteter = underlag utan koppling till affärsmål. */
  const sparade = (forslagQ.data ?? []).filter((f) => !f.affarsplansmal_id);
  const [tarBort, setTarBort] = useState<string | null>(null);
  const taBort = async (id: string) => {
    if (!window.confirm("Ta bort aktiviteten från verkstadens underlag?")) return;
    setTarBort(id);
    try {
      await taBortForslag(id);
      await qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
      toast.success("Borttagen");
    } catch (e) {
      toast.error("Kunde inte ta bort", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setTarBort(null);
    }
  };

  const sparaSlutar = async () => {
    setSparSlutar(true);
    try {
      await uppdateraSession(sessionId, { slutar_vi_gora: slutar.trim() || null });
      await qc.invalidateQueries({ queryKey: ["malverkstan-session", sessionId] });
      toast.success("Sparat");
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSparSlutar(false);
    }
  };


  const harUnderlag = Boolean(nulageText?.trim() && onskatLage?.trim());

  const generera = async () => {
    setGenererar(true);
    try {
      const svar = await aiForflyttningsforslag({
        data: {
          enhetNamn,
          nulage: rikTextTillPlain(nulageText ?? ""),
          onskatLage: rikTextTillPlain(onskatLage ?? ""),
        },
      });
      setSammanfattning(svar.sammanfattning);
      setForslag(svar.forslag);
    } catch (e) {
      toast.error("Kunde inte ta fram förslag", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setGenererar(false);
    }
  };

  const laggTill = async (f: ForflyttningsForslag) => {
    try {
      await skapaForslag({
        session_id: sessionId,
        malomrade_id: null,
        affarsplansmal_id: null,
        titel: f.titel,
        motivering: f.varfor,
        hur_vet_vi: null,
        forslagsstallare_id: userId,
        forslagsstallare_namn: anvandarNamn,
      });
      await qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
      setTillagda((t) => [...t, f.titel]);
      toast.success("Tas med när Rodret föreslår fokusområden");
    } catch (e) {
      toast.error("Kunde inte lägga till", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const sparaEgen = async () => {
    const titel = egenTitel.trim();
    if (!titel) return;
    const motivering = [
      egenVarfor.trim(),
      egenForstaSteg.trim() ? `Första steget: ${egenForstaSteg.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    setSparar(true);
    try {
      await skapaForslag({
        session_id: sessionId,
        malomrade_id: null,
        affarsplansmal_id: null,
        titel,
        motivering: motivering || null,
        hur_vet_vi: null,
        forslagsstallare_id: userId,
        forslagsstallare_namn: anvandarNamn,
      });
      await qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
      setEgnaTillagda((t) => [...t, titel]);
      setEgenTitel("");
      setEgenVarfor("");
      setEgenForstaSteg("");
      toast.success("Tas med när Rodret föreslår fokusområden");
    } catch (e) {
      toast.error("Kunde inte lägga till", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setSparar(false);
    }
  };


  return (
    <div className="space-y-5">
      <StegIntro steg={4} />

      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand-red" />
              <h3 className="font-sans text-base font-bold">Här står vi idag</h3>
            </div>
            {nulageText ? (
              <div className="font-serif text-sm">
                <RikTextVisning text={nulageText} />
              </div>
            ) : (
              <p className="font-serif text-sm text-muted-foreground">
                Nuläget är inte skrivet ännu. Gå tillbaka till Nuläge.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-red text-white">
            <ArrowRight className="h-5 w-5" />
          </span>
        </div>

        <Card className="border-brand-red/30 bg-brand-cream/40">
          <CardContent className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <Compass className="h-4 w-4 text-brand-red" />
              <h3 className="font-sans text-base font-bold">Önskat läge</h3>
            </div>
            {onskatLage ? (
              <div className="font-serif text-sm">
                <RikTextVisning text={onskatLage} />
              </div>
            ) : (
              <p className="font-serif text-sm text-muted-foreground">
                Önskat läge är inte skrivet ännu. Gå tillbaka till Önskat läge.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-brand-red" />
                <h3 className="font-sans text-base font-bold">Vad behöver vi göra?</h3>
              </div>
              <p className="mt-1 max-w-2xl font-serif text-sm text-muted-foreground">
                Utifrån era två texter kan verktyget föreslå aktiviteter och actions som tar er
                dit. Förslagen är ett underlag för samtalet, inte ett facit. Det ni tar med till
                målarbetet används när Rodret föreslår era fokusområden.
              </p>
            </div>
            <Button onClick={generera} disabled={!harUnderlag || genererar}>
              <Sparkles className="mr-1.5 h-4 w-4" />
              {genererar ? "Tar fram förslag…" : "Föreslå aktiviteter"}
            </Button>
          </div>

          {!harUnderlag && (
            <p className="mt-3 rounded-lg border border-dashed border-border p-4 font-serif text-sm text-muted-foreground">
              Skriv först nuläget i Nuläge och önskat läge i Önskat läge, så kan förslagen utgå från er
              egen beskrivning.
            </p>
          )}

          {sammanfattning && (
            <p className="mt-4 rounded-lg border-l-4 border-brand-red/60 bg-muted/40 p-3 font-serif text-sm">
              {sammanfattning}
            </p>
          )}

          {forslag.length > 0 && (
            <ul className="mt-4 space-y-3">
              {forslag.map((f) => {
                const tillagd = tillagda.includes(f.titel);
                return (
                  <li key={f.titel} className="rounded-lg border border-border bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-sans text-sm font-bold">{f.titel}</div>
                        <p className="mt-1 font-serif text-sm text-muted-foreground">{f.varfor}</p>
                        <p className="mt-1 font-serif text-sm">
                          <span className="font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            Första steget:{" "}
                          </span>
                          {f.forsta_steg}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="rounded-full bg-muted px-2.5 py-1 font-sans text-xs font-semibold text-muted-foreground">
                          {TIDSHORISONT[f.tidshorisont]}
                        </span>
                        {kanRedigera &&
                          (tillagd ? (
                            <span className="flex items-center gap-1 font-serif text-xs text-status-green">
                              <Check className="h-3.5 w-3.5" />
                              Medtagen
                            </span>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => laggTill(f)}>
                              Ta med till målarbetet
                            </Button>
                          ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {kanRedigera && (
        <Card className="border-border/70">
          <CardContent className="p-5">
            <button
              type="button"
              onClick={() => setEgenOppen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-brand-red" />
                <span className="font-sans text-base font-bold">Lägg till en egen aktivitet</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${egenOppen ? "rotate-180" : ""}`}
              />
            </button>
            {!egenOppen && egnaTillagda.length > 0 && (
              <p className="mt-2 flex items-center gap-1 font-serif text-sm text-status-green">
                <Check className="h-4 w-4" />
                {egnaTillagda.length} egna aktiviteter tillagda
              </p>
            )}

            {egenOppen && (
              <>
            <p className="mt-1 max-w-2xl font-serif text-sm text-muted-foreground">
              Ni behöver inte utgå från förslagen. Skriv in det ni själva ser behöver göras, så
              hamnar det i steget Registrera verksamhetsmål tillsammans med resten.
            </p>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="egen-titel" className="font-sans text-xs font-bold uppercase tracking-wide">
                  Aktivitet
                </Label>
                <Input
                  id="egen-titel"
                  value={egenTitel}
                  onChange={(e) => setEgenTitel(e.target.value)}
                  placeholder="Till exempel: Samla alla felanmälningar i ett system"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="egen-varfor" className="font-sans text-xs font-bold uppercase tracking-wide">
                  Varför behövs den? (frivilligt)
                </Label>
                <Textarea
                  id="egen-varfor"
                  rows={3}
                  value={egenVarfor}
                  onChange={(e) => setEgenVarfor(e.target.value)}
                  placeholder="Vad blir bättre när det här är gjort?"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="egen-forsta" className="font-sans text-xs font-bold uppercase tracking-wide">
                  Första steget (frivilligt)
                </Label>
                <Textarea
                  id="egen-forsta"
                  rows={3}
                  value={egenForstaSteg}
                  onChange={(e) => setEgenForstaSteg(e.target.value)}
                  placeholder="Vad gör ni först för att komma igång?"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button onClick={sparaEgen} disabled={!egenTitel.trim() || sparar}>
                <Plus className="mr-1.5 h-4 w-4" />
                {sparar ? "Tar med…" : "Ta med till målarbetet"}
              </Button>
              {egnaTillagda.length > 0 && (
                <span className="flex items-center gap-1 font-serif text-sm text-status-green">
                  <Check className="h-4 w-4" />
                  {egnaTillagda.length} egna aktiviteter tillagda
                </span>
              )}
            </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
      <Card className="border-status-green/40">
        <CardContent className="p-5">
          <h3 className="flex items-center gap-2 font-sans text-base font-bold">
            <Check className="h-4 w-4 text-status-green" />
            Sparade aktiviteter ({sparade.length})
          </h3>
          <p className="mt-1 max-w-2xl font-serif text-sm text-muted-foreground">
            Det här har ni tagit med till målarbetet. Det ligger kvar som underlag och kan kopplas till
            ett mål när ni registrerar verksamhetsmål.
          </p>
          {forslagQ.isLoading ? (
            <p className="mt-3 font-serif text-sm text-muted-foreground">Hämtar…</p>
          ) : sparade.length === 0 ? (
            <p className="mt-3 font-serif text-sm text-muted-foreground">
              Inga aktiviteter sparade ännu. Klicka på Ta med till målarbetet för att spara en aktivitet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border/70">
              {sparade.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-sans text-sm font-semibold">{f.titel}</p>
                    {f.motivering && (
                      <p className="mt-0.5 whitespace-pre-line font-serif text-sm text-muted-foreground">
                        {rikTextTillPlain(f.motivering)}
                      </p>
                    )}
                  </div>
                  {kanRedigera && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Ta bort ${f.titel}`}
                      disabled={tarBort === f.id}
                      onClick={() => taBort(f.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card className="border-border/70">
        <CardContent className="p-5">
          <h3 className="font-sans text-base font-bold">Vad slutar vi göra?</h3>
          <p className="mt-1 max-w-2xl font-serif text-sm text-muted-foreground">
            Det nya behöver plats. Skriv ned vad ni slutar med eller gör mindre av. Det följer med
            i sammanfattningen när verkstaden är klar.
          </p>
          <Textarea
            className="mt-3"
            rows={3}
            value={slutar}
            onChange={(e) => setSlutar(e.target.value)}
            disabled={!kanRedigera}
            placeholder="Till exempel: Vi slutar ha veckomöten som bara handlar om information"
          />
          {kanRedigera && (
            <Button
              className="mt-3"
              size="sm"
              onClick={sparaSlutar}
              disabled={sparSlutar || slutar.trim() === (slutarViGora ?? "").trim()}
            >
              {sparSlutar ? "Sparar…" : "Spara"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
