import { rikTextTillPlain } from "@/lib/rik-text";
import { useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText, RikTextVisning } from "@/components/rik-text";
import {
  kaptenenMalkoll,
  type MalkollResult,
} from "@/lib/kaptenen-malkoll.functions";
import { Sparkles, ArrowRightLeft, Plus, Check, MessageCircleQuestion, Leaf, Pencil, X, Users, BookOpen, CircleAlert } from "lucide-react";
import { KLIMATOMRADEN } from "@/lib/klimatkoppling";
import { cn } from "@/lib/utils";
import { malfeedbackSnapshot } from "@/lib/malfeedback-utkast";

export type MalkollIndikator = {
  namn: string;
  enhet: string;
  utgangsvarde: string;
  malvarde: string;
  varfor?: string;
};

const BEDOMNING = {
  bra: { text: "Bra", klass: "bg-status-green-bg text-status-green ring-status-green/30" },
  delvis: { text: "Delvis", klass: "bg-status-yellow-bg text-[color:oklch(0.4_0.13_85)] ring-status-yellow/40" },
  behover_tydliggoras: { text: "Behöver tydliggöras", klass: "bg-status-red-bg text-brand-red ring-brand-red/25" },
} as const;

const MATARE = [
  { key: "effektmal", etikett: "Effektmål, inte aktivitet" },
  { key: "matbart", etikett: "Går att följa upp" },
  { key: "paverkbart", etikett: "Påverkbart för enheten" },
  { key: "nytta", etikett: "Nytta för hyresgäst eller kollega" },
  { key: "avgransat", etikett: "Avgränsat och tydligt" },
] as const;

export function MalkollPanel({
  titel,
  beskrivning,
  hurVetVi,
  onTitel,
  onBeskrivning,
  onHurVetVi,
  enhetNamn,
  malomrade,
  affarsmal,
  allaAffarsmal,
  nyckeltal,
  aktiviteter,
  onBytAffarsmal,
  allaMalomraden,
  berorAven,
  onToggleBeror,
  onLaggTillIndikator,
  onLaggTillAktivitet,
  onTaBortNyckeltal,
  onTaBortAktivitet,
}: {
  titel: string;
  beskrivning: string;
  hurVetVi: string;
  onTitel: (v: string) => void;
  onBeskrivning: (v: string) => void;
  onHurVetVi: (v: string) => void;
  enhetNamn?: string;
  malomrade?: { titel: string; beskrivning?: string } | null;
  affarsmal?: { titel: string; text?: string; indikatorer?: string } | null;
  allaAffarsmal?: { id: string; titel: string; malomrade_titel?: string }[];
  nyckeltal?: { namn: string; enhet: string; utgangsvarde: string; malvarde: string }[];
  aktiviteter?: { titel: string; beskrivning?: string }[];
  onBytAffarsmal?: (id: string) => void;
  allaMalomraden?: { id: string; titel: string; beskrivning?: string | null }[];
  berorAven?: string[];
  onToggleBeror?: (id: string) => void;
  onLaggTillIndikator?: (ind: MalkollIndikator) => void;
  onLaggTillAktivitet?: (titel: string) => void;
  onTaBortNyckeltal?: (index: number) => void;
  onTaBortAktivitet?: (index: number) => void;
}) {
  const kollFn = useServerFn(kaptenenMalkoll);
  const [busy, setBusy] = useState(false);
  const [svar, setSvar] = useState<MalkollResult | null>(null);
  const [forra, setForra] = useState<MalkollResult | null>(null);
  const [anvanda, setAnvanda] = useState<Set<string>>(new Set());
  const [bedomtUnderlag, setBedomtUnderlag] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const titelRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [nyNt, setNyNt] = useState<MalkollIndikator>({ namn: "", enhet: "", utgangsvarde: "", malvarde: "" });
  const [nyAkt, setNyAkt] = useState("");

  const aktuelltUnderlag = malfeedbackSnapshot({ titel, beskrivning, hurVetVi, affarsmal, malomrade, berorAven, nyckeltal, aktiviteter });
  const andratSedanBedomning = !!svar && bedomtUnderlag !== aktuelltUnderlag;

  const anvandFormulering = (forslag: { titel: string; beskrivning: string }) => {
    onTitel(forslag.titel);
    onBeskrivning(forslag.beskrivning);
    editorRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    titelRef.current?.focus({ preventScroll: true });
  };

  const testa = async () => {
    const skickatUnderlag = aktuelltUnderlag;
    setBusy(true);
    try {
      const res = await kollFn({
        data: {
          titel,
          beskrivning,
          hur_vet_vi: hurVetVi,
          enhet_namn: enhetNamn ?? "",
          malomrade: malomrade ? { titel: malomrade.titel, beskrivning: malomrade.beskrivning ?? "" } : null,
          affarsmal: affarsmal
            ? { titel: affarsmal.titel, text: affarsmal.text ?? "", indikatorer: affarsmal.indikatorer ?? "" }
            : null,
          alla_affarsmal: (allaAffarsmal ?? []).map((a) => ({
            id: a.id,
            titel: a.titel,
            malomrade_titel: a.malomrade_titel ?? "",
          })),
          alla_malomraden: (allaMalomraden ?? []).map((o) => ({ id: o.id, titel: o.titel, beskrivning: o.beskrivning ?? "" })),
          beror_aven: berorAven ?? [],
          nyckeltal: nyckeltal ?? [],
          aktiviteter: (aktiviteter ?? []).map((a) => ({ titel: a.titel, beskrivning: a.beskrivning ?? "" })),
          tidigare_feedback: svar?.samlad_kommentar ?? null,
        },
      });
      setForra(svar);
      setSvar(res);
      setBedomtUnderlag(skickatUnderlag);
      setAnvanda(new Set());
    } catch (e) {
      toast.error("Rodret kunde inte svara", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setBusy(false);
    }
  };

  const nyckeltalLista = (nyckeltal ?? []).filter((n) => n.namn.trim());
  const aktivitetLista = (aktiviteter ?? []).filter((a) => a.titel.trim());
  const olast = true;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div ref={editorRef} className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:max-h-[calc(90dvh-12rem)] lg:overflow-y-auto lg:pr-2">
        <div className="space-y-3">
          <div>
            <h3 className="flex items-center gap-2 font-sans text-lg font-bold"><Pencil className="h-4 w-4 shrink-0 text-primary" /> Justera ert mål</h3>
          </div>
          <div role="status" aria-live="polite" className={cn("flex items-start gap-2 rounded-md border p-3 text-sm", andratSedanBedomning ? "border-status-yellow/40 bg-status-yellow-bg text-foreground" : "border-border bg-muted/40 text-muted-foreground")}>
            {andratSedanBedomning && <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{andratSedanBedomning ? "Målet har ändrats sedan bedömningen." : svar ? "Feedbacken gäller formuleringen nedan." : "Ändringarna sparas när ni väljer att spara målet."}</span>
          </div>
          <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={testa} disabled={busy || !titel.trim()}>
            <Sparkles className="mr-1.5 h-4 w-4" />
            {busy ? "Rodret tänker…" : svar ? "Få feedback på ändringarna" : "Ge feedback"}
          </Button>
        </div>

        <Sektion rubrik="Titel">
          <Label htmlFor={`${id}-titel`} className="sr-only">Målets titel</Label>
          <Input ref={titelRef} id={`${id}-titel`} value={titel} onChange={(e) => onTitel(e.target.value)} className="min-h-11 text-base" />
        </Sektion>

        <Sektion rubrik="Beskrivning">
          <Label htmlFor={`${id}-beskrivning`} className="sr-only">Målets beskrivning</Label>
          <RichText id={`${id}-beskrivning`} placeholder="Målets beskrivning" rows={4} value={beskrivning} onChange={(e) => onBeskrivning(e.target.value)} />
        </Sektion>

        <Sektion rubrik="Så vet vi att vi lyckats">
          <Label htmlFor={`${id}-uppfoljning`} className="sr-only">Så vet vi att vi lyckats</Label>
          <RichText id={`${id}-uppfoljning`} placeholder="Så vet vi att vi lyckats" rows={2} value={hurVetVi} onChange={(e) => onHurVetVi(e.target.value)} />
        </Sektion>

        {affarsmal && (
          <Sektion rubrik="Affärsmål">
            <div className="font-sans text-sm font-bold">{affarsmal.titel}</div>
          </Sektion>
        )}

        <Sektion rubrik={`Nyckeltal (${nyckeltalLista.length})`}>
          {nyckeltalLista.length === 0 ? (
            <em className="font-serif text-sm text-muted-foreground">Inga nyckeltal ännu</em>
          ) : (
            <ul className="space-y-1">
              {(nyckeltal ?? []).map((n, i) =>
                n.namn.trim() ? (
                  <li key={i} className="flex items-start justify-between gap-2 font-serif text-sm">
                    <span>
                      <span className="font-semibold">{n.namn}</span>
                      <span className="text-muted-foreground">
                        {" "}· idag {n.utgangsvarde || "?"} → mål {n.malvarde || "?"} {n.enhet}
                      </span>
                    </span>
                    {olast && onTaBortNyckeltal && (
                      <Button variant="ghost" size="icon" type="button" onClick={() => onTaBortNyckeltal(i)} className="h-11 w-11 shrink-0 text-muted-foreground hover:text-brand-red" aria-label="Ta bort nyckeltal">
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ) : null,
              )}
            </ul>
          )}
          {olast && onLaggTillIndikator && (
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Input placeholder="Namn" value={nyNt.namn} onChange={(e) => setNyNt({ ...nyNt, namn: e.target.value })} className="col-span-2" />
              <Input placeholder="Idag" value={nyNt.utgangsvarde} onChange={(e) => setNyNt({ ...nyNt, utgangsvarde: e.target.value })} />
              <Input placeholder="Mål" value={nyNt.malvarde} onChange={(e) => setNyNt({ ...nyNt, malvarde: e.target.value })} />
              <Input placeholder="Enhet" value={nyNt.enhet} onChange={(e) => setNyNt({ ...nyNt, enhet: e.target.value })} />
              <Button
                size="sm"
                variant="outline"
                className="col-span-2 justify-self-start sm:col-span-5"
                disabled={!nyNt.namn.trim()}
                onClick={() => {
                  onLaggTillIndikator(nyNt);
                  setNyNt({ namn: "", enhet: "", utgangsvarde: "", malvarde: "" });
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Lägg till nyckeltal
              </Button>
            </div>
          )}
        </Sektion>

        <Sektion rubrik={`Aktiviteter (${aktivitetLista.length})`}>
          {aktivitetLista.length === 0 ? (
            <em className="font-serif text-sm text-muted-foreground">Inga aktiviteter ännu</em>
          ) : (
            <ul className="space-y-1">
              {(aktiviteter ?? []).map((a, i) =>
                a.titel.trim() ? (
                  <li key={i} className="flex items-start justify-between gap-2 font-serif text-sm">
                    <span>• {a.titel}</span>
                    {olast && onTaBortAktivitet && (
                      <Button variant="ghost" size="icon" type="button" onClick={() => onTaBortAktivitet(i)} className="h-11 w-11 shrink-0 text-muted-foreground hover:text-brand-red" aria-label="Ta bort aktivitet">
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ) : null,
              )}
            </ul>
          )}
          {olast && onLaggTillAktivitet && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Input placeholder="Ny aktivitet" value={nyAkt} onChange={(e) => setNyAkt(e.target.value)} />
              <Button
                size="sm"
                variant="outline"
                disabled={!nyAkt.trim()}
                onClick={() => {
                  onLaggTillAktivitet(nyAkt.trim());
                  setNyAkt("");
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Lägg till
              </Button>
            </div>
          )}
        </Sektion>
      </div>

      <div className="min-w-0 space-y-4 break-words">
        {!svar && (
          <div className="rounded-lg border border-dashed border-border p-6 text-center font-sans text-sm text-muted-foreground">
            Tryck på Ge feedback. Rodret bedömer hur målet är uppbyggt, om nyckeltalen är mätbara
            och rätt valda, om aktiviteterna räcker, och föreslår justeringar.
          </div>
        )}

        {svar && (
          <>
            {/* 1. Sammanfattning */}
            <Steg nr={1} rubrik="Så här tycker Rodret">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-3 py-1 font-sans text-sm font-bold ring-1",
                    BEDOMNING[svar.samlad_bedomning].klass,
                  )}
                >
                  {BEDOMNING[svar.samlad_bedomning].text}
                </span>
                {forra && forra.samlad_bedomning !== svar.samlad_bedomning && (
                  <span className="font-sans text-xs text-muted-foreground">
                    Förra gången: {BEDOMNING[forra.samlad_bedomning].text}
                  </span>
                )}
              </div>
              <p className="mt-2 font-serif text-base leading-relaxed">{svar.samlad_kommentar}</p>
              {svar.styrkor.length > 0 && (
                <div className="mt-3 rounded-md bg-status-green-bg p-3">
                  <div className="font-sans text-xs font-bold uppercase tracking-wide text-status-green">Det här är bra</div>
                  <ul className="mt-1 space-y-1 font-serif text-sm">
                    {svar.styrkor.map((p, i) => (
                      <li key={i} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-status-green" />{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Steg>

            {/* 2. Att göra */}
            {svar.forbattringsomraden.length > 0 && (
              <Steg nr={2} rubrik="Gör det här för att förbättra målet">
                <ol className="space-y-2">
                  {svar.forbattringsomraden.map((p, i) => (
                    <li key={i} className="flex gap-3 font-serif text-sm">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-red font-sans text-[11px] font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ol>
              </Steg>
            )}

            {/* 3. Förslag på formulering */}
            <Steg nr={3} rubrik="Förslag på ny formulering" hjalp="Förslaget fylls i i målet. Anpassa texten innan ni sparar.">
              <div className="grid gap-3 sm:grid-cols-2">
                <Forslagskort
                  rubrik="Liten justering"
                  titel={svar.forslag_forsiktigt.titel}
                  beskrivning={svar.forslag_forsiktigt.beskrivning}
                  onAnvand={() => anvandFormulering(svar.forslag_forsiktigt)}
                />
                <Forslagskort
                  rubrik="Tydligare effekt"
                  titel={svar.forslag_effektorienterat.titel}
                  beskrivning={svar.forslag_effektorienterat.beskrivning}
                  onAnvand={() => anvandFormulering(svar.forslag_effektorienterat)}
                />
              </div>
            </Steg>

            {/* 4. Nyckeltal och aktiviteter */}
            {(svar.foreslagna_indikatorer.length > 0 || svar.aktivitetsomdome) && (
              <Steg nr={4} rubrik="Nyckeltal och aktiviteter">
                <div className="space-y-4">
                  {svar.foreslagna_indikatorer.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-sans text-sm font-bold">Nyckeltal ni kan lägga till</div>
                      {svar.foreslagna_indikatorer.map((ind, i) => {
                        const nyckel = `${ind.namn}-${i}`;
                        const tillagd = anvanda.has(nyckel);
                        return (
                          <div key={nyckel} className="flex items-start justify-between gap-3 rounded-md bg-muted/40 p-2">
                            <div className="min-w-0">
                              <div className="font-sans text-sm font-semibold">
                                {ind.namn} {ind.enhet && <span className="text-muted-foreground">({ind.enhet})</span>}
                              </div>
                              <div className="font-serif text-xs text-muted-foreground">
                                Från {ind.utgangsvarde || "?"} till {ind.malvarde || "?"}. {ind.varfor}
                              </div>
                            </div>
                            {onLaggTillIndikator && (
                              <Button size="sm" variant="outline" disabled={tillagd}
                                onClick={() => { onLaggTillIndikator(ind); setAnvanda((s) => new Set(s).add(nyckel)); }}>
                                {tillagd ? <Check className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
                                {tillagd ? "Tillagd" : "Lägg till"}
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {svar.aktivitetsomdome && (
                    <div className="space-y-2">
                      <div className="font-sans text-sm font-bold">
                        Aktiviteterna {svar.aktivitetsomdome.racker_de ? "räcker för målet" : "räcker troligen inte"}
                      </div>
                      <p className="font-serif text-sm text-muted-foreground">{rikTextTillPlain(svar.aktivitetsomdome.kommentar)}</p>
                      {svar.aktivitetsomdome.saknas.map((s, i) => {
                        const nyckel = `akt-${i}-${s}`;
                        const tillagd = anvanda.has(nyckel);
                        return (
                          <div key={i} className="flex items-start justify-between gap-3 rounded-md bg-muted/40 p-2 font-serif text-sm">
                            <span>{s}</span>
                            {onLaggTillAktivitet && (
                              <Button size="sm" variant="outline" disabled={tillagd}
                                onClick={() => { onLaggTillAktivitet(s); setAnvanda((x) => new Set(x).add(nyckel)); }}>
                                {tillagd ? <Check className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
                                {tillagd ? "Tillagd" : "Lägg till"}
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Steg>
            )}

            {/* 5. Affärsmål och hållbarhet */}
            {(svar.affarsmalsmatchning.battre_affarsmal || svar.ovriga_malomraden?.length > 0 || svar.hallbarhet.koppling || svar.hallbarhet.forslag || svar.social.koppling || svar.social.forslag || svar.dokumentstod.length > 0) && (
              <Steg nr={5} rubrik="Affärsmål, klimat och social hållbarhet">
                <div className="space-y-3">
                  {svar.affarsmalsmatchning.battre_affarsmal && (
                    <div className="rounded-md border border-brand-red/30 bg-brand-cream/40 p-3">
                      <div className="font-sans text-xs font-bold uppercase tracking-wide text-brand-red">Passar kanske bättre under</div>
                      <div className="mt-1 font-sans text-sm font-bold">{svar.affarsmalsmatchning.battre_affarsmal.titel}</div>
                      <p className="mt-1 font-serif text-sm">{svar.affarsmalsmatchning.battre_affarsmal.varfor}</p>
                      {onBytAffarsmal && (
                        <Button size="sm" variant="outline" className="mt-2"
                          onClick={() => {
                            const forslag = svar.affarsmalsmatchning.battre_affarsmal;
                            if (forslag) onBytAffarsmal(forslag.id);
                          }}>
                          <ArrowRightLeft className="mr-1.5 h-4 w-4" /> Byt till det här affärsmålet
                        </Button>
                      )}
                    </div>
                  )}
                  {svar.ovriga_malomraden?.length > 0 && (
                    <div className="rounded-md border border-brand-red/30 bg-brand-cream/40 p-3">
                      <div className="font-sans text-xs font-bold uppercase tracking-wide text-brand-red">Målet kan även beröra</div>
                      <p className="mt-1 text-xs text-muted-foreground">Huvudområdet ligger kvar. Kryssa i om ni håller med, så kopplas målet även hit.</p>
                      <div className="mt-2 space-y-2">
                        {svar.ovriga_malomraden.map((o) => {
                          const on = (berorAven ?? []).includes(o.id);
                          return (
                            <label key={o.id} className="flex cursor-pointer items-start gap-2 rounded-md bg-white/70 p-2">
                              <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" checked={on}
                                disabled={!onToggleBeror} onChange={() => onToggleBeror?.(o.id)} />
                              <span>
                                <span className="font-sans text-sm font-bold">{o.titel}</span>
                                <span className="block font-serif text-sm">{o.varfor}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {(svar.hallbarhet.koppling || svar.hallbarhet.forslag) && (
                    <div className="rounded-md border border-status-green/40 bg-status-green-bg p-3">
                      <div className="flex items-center gap-2 font-sans text-sm font-bold text-status-green">
                        <Leaf className="h-4 w-4" /> Klimat
                        {svar.hallbarhet.omrade !== "inget" && (
                          <span className="font-normal">· {KLIMATOMRADEN.find((o) => o.id === svar.hallbarhet.omrade)?.namn}</span>
                        )}
                      </div>
                      {svar.hallbarhet.koppling && <p className="mt-1 font-serif text-sm">{svar.hallbarhet.koppling}</p>}
                      {svar.hallbarhet.forslag && <p className="mt-1 font-serif text-sm text-muted-foreground">{svar.hallbarhet.forslag}</p>}
                    </div>
                  )}
                  {(svar.social.koppling || svar.social.forslag) && (
                    <div className="rounded-md border border-brand-teal/40 bg-brand-teal/5 p-3">
                      <div className="flex items-center gap-2 font-sans text-sm font-bold text-brand-teal">
                        <Users className="h-4 w-4" /> Social hållbarhet
                        {svar.social.omrade && <span className="font-normal">· {svar.social.omrade}</span>}
                      </div>
                      {svar.social.koppling && <p className="mt-1 font-serif text-sm">{svar.social.koppling}</p>}
                      {svar.social.forslag && <p className="mt-1 font-serif text-sm text-muted-foreground">{svar.social.forslag}</p>}
                    </div>
                  )}
                  {svar.dokumentstod.length > 0 && (
                    <div className="rounded-md border border-border bg-muted/40 p-3">
                      <div className="flex items-center gap-2 font-sans text-sm font-bold">
                        <BookOpen className="h-4 w-4" /> Det här säger Organisationen:s styrande dokument
                      </div>
                      <ul className="mt-2 space-y-2.5">
                        {svar.dokumentstod.map((d, i) => (
                          <li key={i} className="text-sm">
                            <p className="font-serif italic">"{d.citat}"</p>
                            <p className="mt-0.5 font-sans text-xs text-muted-foreground">{d.dokument}{d.varfor ? ` · ${d.varfor}` : ""}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </Steg>
            )}

            {/* Fråga till gruppen */}
            <div className="rounded-lg border border-brand-red/30 bg-brand-cream/60 p-4">
              <div className="flex items-center gap-2 font-sans text-sm font-bold text-brand-red">
                <MessageCircleQuestion className="h-4 w-4" /> Prata om det här i gruppen
              </div>
              <p className="mt-1 font-serif text-lg leading-relaxed">{svar.en_fraga_till_gruppen}</p>
            </div>

            {/* Detaljerad bedömning */}
            <details className="rounded-lg border border-border bg-card p-4">
              <summary className="cursor-pointer font-sans text-sm font-semibold">
                Se hela bedömningen punkt för punkt
              </summary>
              <div className="mt-3 space-y-2">
                {MATARE.map((m) => (
                  <Matare key={m.key} etikett={m.etikett} niva={svar.betyg[m.key].niva}
                    forraNiva={forra?.betyg[m.key].niva} kommentar={svar.betyg[m.key].kommentar} />
                ))}
                <Matare etikett="Bidrar till affärsmålet" niva={svar.affarsmalsmatchning.niva}
                  forraNiva={forra?.affarsmalsmatchning.niva} kommentar={svar.affarsmalsmatchning.kommentar} />
                <Matare etikett="Klimatperspektiv" niva={svar.hallbarhet.niva}
                  forraNiva={forra?.hallbarhet.niva} kommentar={svar.hallbarhet.kommentar} />
                <Matare etikett="Social hållbarhet" niva={svar.social.niva}
                  forraNiva={forra?.social?.niva} kommentar={svar.social.kommentar} />
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}

function Matare({
  etikett,
  niva,
  forraNiva,
  kommentar,
}: {
  etikett: string;
  niva: number;
  forraNiva?: number;
  kommentar: string;
}) {
  const farg = niva >= 3 ? "bg-status-green" : niva === 2 ? "bg-status-yellow" : "bg-brand-red";
  return (
    <div className="border-b border-border pb-2 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <span className="font-sans text-sm font-semibold">{etikett}</span>
        <span className="flex items-center gap-1">
          <span className="mr-1 font-sans text-xs text-muted-foreground">{niva >= 3 ? "Bra" : niva === 2 ? "Delvis" : "Behöver jobbas med"}</span>
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              className={cn(
                "h-2.5 w-7 rounded-full transition-all duration-500",
                i <= Math.max(niva, 1) ? farg : "bg-status-neutral-bg",
              )}
            />
          ))}
        </span>
      </div>
      <p className="mt-0.5 font-serif text-xs text-muted-foreground">
        {kommentar}
        {typeof forraNiva === "number" && forraNiva !== niva && (
          <span className="ml-1 font-sans font-semibold text-foreground">
            (förra gången {forraNiva} av 3, nu {niva} av 3)
          </span>
        )}
      </p>
    </div>
  );
}

function Lista({ titel, punkter }: { titel: string; punkter: string[] }) {
  if (punkter.length === 0) return null;
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="font-sans text-sm font-bold">{titel}</div>
      <ul className="mt-1 list-disc space-y-1 pl-5 font-serif text-sm">
        {punkter.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
    </div>
  );
}

function Forslagskort({
  rubrik,
  titel,
  beskrivning,
  onAnvand,
}: {
  rubrik: string;
  titel: string;
  beskrivning: string;
  onAnvand: () => void;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-border p-3">
      <div className="font-hand text-sm text-muted-foreground">{rubrik}</div>
      <div className="font-sans text-sm font-bold">{titel}</div>
      <p className="mt-1 flex-1 font-serif text-sm">{beskrivning}</p>
      <Button size="sm" variant="outline" className="mt-2 min-h-11 self-start" onClick={onAnvand}>
        <Pencil className="h-4 w-4" /> Använd förslaget
      </Button>
    </div>
  );
}

function Sektion({ rubrik, children }: { rubrik: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-3 break-words">
      <div className="mb-1 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {rubrik}
      </div>
      {children}
    </div>
  );
}

function Steg({ nr, rubrik, hjalp, children }: { nr: number; rubrik: string; hjalp?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground font-sans text-sm font-bold text-background">
          {nr}
        </span>
        <div>
          <h4 className="font-sans text-base font-bold leading-7">{rubrik}</h4>
          {hjalp && <p className="font-sans text-xs text-muted-foreground">{hjalp}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
