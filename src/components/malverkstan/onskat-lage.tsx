import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RichText, RikTextVisning } from "@/components/rik-text";
import { uppdateraSession, fetchInspel } from "@/lib/malverkstan";
import { FRAGOR as INSPEL_FRAGOR } from "@/components/malverkstan/inspel-samling";
import { aiSammanstallInspel } from "@/lib/ai-nulage.functions";

const NULAGE_FRAGOR = INSPEL_FRAGOR.nulage;
const ONSKAT_FRAGOR = INSPEL_FRAGOR.onskat;
import { HALLBARHETSFRAGOR, KLIMATOMRADEN } from "@/lib/klimatkoppling";
import { ArrowRight, Compass, Leaf, MapPin, Sparkles, Users } from "lucide-react";

type SparStatusTyp = "sparat" | "sparar" | "osparat" | "fel";

/** Sparar texten av sig själv en kort stund efter att man slutat skriva. */
function useAutosparad(varde: string | null, spara: (t: string) => Promise<void>) {
  const [text, setText] = useState(varde ?? "");
  const [status, setStatus] = useState<SparStatusTyp>("sparat");
  const senastSparad = useRef(varde ?? "");
  const textRef = useRef(text);
  textRef.current = text;
  const sparaRef = useRef(spara);
  sparaRef.current = spara;

  // Ny text från andra (eller efter omladdning) tas bara in när vi inte har egna osparade ändringar.
  useEffect(() => {
    const ny = varde ?? "";
    if (textRef.current === senastSparad.current) setText(ny);
    senastSparad.current = ny;
  }, [varde]);

  const kor = async (t: string) => {
    if (t === senastSparad.current) return;
    setStatus("sparar");
    try {
      await sparaRef.current(t);
      senastSparad.current = t;
      setStatus(textRef.current === t ? "sparat" : "osparat");
    } catch {
      setStatus("fel");
    }
  };

  useEffect(() => {
    if (text === senastSparad.current) return;
    setStatus("osparat");
    const id = setTimeout(() => void kor(text), 1200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  // Spara direkt om man lämnar steget eller stänger fliken mitt i skrivandet.
  useEffect(() => {
    const spolaUt = () => {
      if (textRef.current !== senastSparad.current) void sparaRef.current(textRef.current);
    };
    window.addEventListener("beforeunload", spolaUt);
    return () => {
      window.removeEventListener("beforeunload", spolaUt);
      spolaUt();
    };
  }, []);

  return { text, setText, status };
}

function SparStatus({ status }: { status: SparStatusTyp }) {
  const text = {
    sparat: "✓ Sparat automatiskt",
    sparar: "Sparar…",
    osparat: "Sparar strax…",
    fel: "Kunde inte spara. Kontrollera nätet, vi försöker igen när du skriver.",
  }[status];
  return (
    <p
      className={`mt-2 font-serif text-xs ${status === "fel" ? "text-destructive" : "text-muted-foreground"}`}
    >
      {text}
    </p>
  );
}

/**
 * Teamet beskriver var de vill vara om ett år. Nuläget till vänster,
 * önskat läge till höger, och skillnaden däremellan är förflyttningen
 * som målen sedan ska svara mot.
 */
export function OnskatLageKort({
  sessionId,
  ar,
  enhetNamn,
  varde,
  kanRedigera,
}: {
  sessionId: string;
  ar: number;
  enhetNamn: string;
  varde: string | null;
  kanRedigera: boolean;
}) {
  const qc = useQueryClient();
  const { text, setText, status } = useAutosparad(varde, async (t) => {
    await uppdateraSession(sessionId, { onskat_lage: t.trim() || null });
    await qc.invalidateQueries({ queryKey: ["malverkstan-session", sessionId] });
  });
  const [genererar, setGenererar] = useState(false);

  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", sessionId],
    queryFn: () => fetchInspel(sessionId),
    refetchInterval: 5000,
  });
  const onskatInspel = (inspel.data ?? []).filter((i) => i.typ === "onskat");

  const sammanstall = async () => {
    setGenererar(true);
    try {
      const grupper = ONSKAT_FRAGOR.map((f) => ({
        fraga: f.fraga,
        svar: onskatInspel.filter((i) => i.pastaende_nyckel === f.nyckel).map((i) => i.text),
      }));
      const ovriga = onskatInspel
        .filter((i) => !i.pastaende_nyckel)
        .map((i) => i.text);
      if (ovriga.length) grupper.push({ fraga: "Övrigt som lyfts", svar: ovriga });

      const svar = await aiSammanstallInspel({
        data: { enhetNamn, typ: "onskat", underlag: grupper.filter((g) => g.svar.length > 0) },
      });
      setText(svar.text);
      toast.success("Förslag inlagt", {
        description: "Läs igenom, ändra fritt. Allt sparas automatiskt.",
      });
    } catch (e) {
      toast.error("AI-hjälpen kunde inte användas just nu", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setGenererar(false);
    }
  };


  return (
    <Card className="border-brand-red/30 bg-brand-cream/40">
      <CardContent className="p-5">
        <div className="mb-2 flex items-center gap-2">
          <Compass className="h-4 w-4 text-brand-red" />
          <h3 className="font-sans text-base font-bold">Önskat läge {ar}</h3>
        </div>
        <p className="mb-3 font-serif text-sm text-muted-foreground">
          Beskriv tillsammans var {enhetNamn} vill vara om ett år. Vad gör vi då som vi inte gör
          idag, och hur jobbar vi? Skillnaden mellan nuläget och det här är er förflyttning, och den
          är utgångspunkten när ni sedan formar målen. Svara gärna på frågorna:
        </p>
        <ul className="mb-3 list-disc space-y-0.5 pl-5 font-serif text-sm text-muted-foreground">
          {HALLBARHETSFRAGOR.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>

        {kanRedigera ? (
          <>
            {onskatInspel.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-white/70 p-3">
                <Button size="sm" variant="outline" onClick={sammanstall} disabled={genererar}>
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  {genererar ? "Sammanställer…" : "Sammanställ teamets inspel"}
                </Button>
                <span className="font-serif text-xs text-muted-foreground">
                  {onskatInspel.length} inspel. Förslaget ersätter texten i rutan och sparas
                  automatiskt. Ni kan ändra fritt.
                </span>
              </div>
            )}
            <RichText
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Om ett år har vi…"
              className="min-h-32"
            />
            <SparStatus status={status} />
          </>
        ) : text ? (
          <div className="font-serif text-sm">
            <RikTextVisning text={text} />
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-4 font-serif text-sm text-muted-foreground">
            Facilitatorn skriver ned gruppens önskade läge här.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Teamets egen beskrivning av nuläget. Siffrorna från förra året finns som
 * underlag, men det är den här texten som sätter ord på var ni står.
 */
export function NulageTextKort({
  sessionId,
  enhetNamn,
  varde,
  kanRedigera,
}: {
  sessionId: string;
  enhetNamn: string;
  varde: string | null;
  kanRedigera: boolean;
}) {
  const qc = useQueryClient();
  const { text, setText, status } = useAutosparad(varde, async (t) => {
    await uppdateraSession(sessionId, { nulage_text: t.trim() || null });
    await qc.invalidateQueries({ queryKey: ["malverkstan-session", sessionId] });
  });
  const [genererar, setGenererar] = useState(false);

  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", sessionId],
    queryFn: () => fetchInspel(sessionId),
    refetchInterval: 5000,
  });
  const nulageInspel = (inspel.data ?? []).filter((i) => i.typ === "nulage");

  const sammanstall = async () => {
    setGenererar(true);
    try {
      const grupper = NULAGE_FRAGOR.filter((f) => !f.sidofraga).map((f) => ({
        fraga: f.fraga,
        svar: nulageInspel.filter((i) => i.pastaende_nyckel === f.nyckel).map((i) => i.text),
      }));
      const ovriga = nulageInspel
        .filter((i) => !i.pastaende_nyckel)
        .map((i) => i.text);
      if (ovriga.length) grupper.push({ fraga: "Övrigt som lyfts", svar: ovriga });

      const svar = await aiSammanstallInspel({
        data: { enhetNamn, typ: "nulage", underlag: grupper.filter((g) => g.svar.length > 0) },
      });
      setText(svar.text);
      toast.success("Förslag inlagt", {
        description: "Läs igenom, ändra fritt. Allt sparas automatiskt.",
      });
    } catch (e) {
      toast.error("AI-hjälpen kunde inte användas just nu", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setGenererar(false);
    }
  };


  return (
    <Card className="border-border/70">
      <CardContent className="p-5">
        <div className="mb-2 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-brand-red" />
          <h3 className="font-sans text-base font-bold">Här står vi idag</h3>
        </div>
        <p className="mb-3 font-serif text-sm text-muted-foreground">
          Beskriv tillsammans nuläget för {enhetNamn}, med era egna ord. Ni kan också låta verktyget
          väva ihop teamets inspel till ett förslag, och sedan ändra fritt.
        </p>

        {kanRedigera ? (
          <>
            {nulageInspel.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3">
                <Button size="sm" variant="outline" onClick={sammanstall} disabled={genererar}>
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  {genererar ? "Sammanställer…" : "Sammanställ teamets inspel"}
                </Button>
                <span className="font-serif text-xs text-muted-foreground">
                  {nulageInspel.length} inspel. Förslaget ersätter texten i rutan och sparas
                  automatiskt. Ni kan ändra fritt.
                </span>
              </div>
            )}
            <RichText
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Idag gör vi…"
              className="min-h-32"
            />
            <SparStatus status={status} />
          </>
        ) : text ? (
          <div className="font-serif text-sm">
            <RikTextVisning text={text} />
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-4 font-serif text-sm text-muted-foreground">
            Facilitatorn skriver ned gruppens nuläge här.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Så arbetar gruppen fram nuläge och önskat läge utan att de mest
 * talföra tar hela utrymmet: tyst enskilt först, sedan en runda där
 * alla säger sitt, sedan gemensam text.
 */
export function ArbetssattKort() {
  const steg = [
    {
      titel: "1. Tyst insamling, 5 minuter",
      text: "Alla svarar med egna ord på tre korta frågor, från sin egen telefon. Inga namn visas, och det går bra att hoppa över en fråga.",
    },
    {
      titel: "2. Titta på den samlade bilden",
      text: "Facilitatorn visar sammanställningen på skärmen. Ni pratar om det som står, inte om vem som skrivit vad. Ingen behöver försvara sin punkt.",
    },
    {
      titel: "3. Skriv ihop texten",
      text: "Formulera den gemensamma texten utifrån bilden. Det som bara en person lyfte får också finnas kvar.",
    },
  ];

  return (
    <details className="rounded-lg border border-border bg-muted/40 p-4" open>
      <summary className="flex cursor-pointer items-center gap-2 font-sans text-sm font-bold">
        <Users className="h-4 w-4 text-brand-red" />
        Så här gör ni, så alla kommer till tals
      </summary>
      <p className="mt-2 font-serif text-sm text-muted-foreground">
        Lämnar ni frågan öppen i rummet blir det de mest talföra som svarar. Samla därför in tyst och
        utan namn först, titta på bilden tillsammans, och skriv den gemensamma texten sist. Ingen
        behöver prestera inför gruppen.
      </p>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {steg.map((s) => (
          <li key={s.titel} className="rounded-lg border border-border bg-white p-3">
            <div className="font-sans text-sm font-bold">{s.titel}</div>
            <p className="mt-1 font-serif text-xs text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
      <p className="mt-3 font-serif text-xs text-muted-foreground">
        Tips till facilitatorn: fråga aktivt den som inte sagt något, och låt chefen svara sist så
        att gruppens bild inte styrs från början.
      </p>
    </details>
  );
}

/** Kort påminnelse om förflyttningen, visas i senare steg. */
export function OnskatLagePaminnelse({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className="rounded-lg border border-brand-red/30 bg-brand-cream/40 p-4">
      <div className="mb-1 flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-wide text-brand-red">
        <ArrowRight className="h-3.5 w-3.5" />
        Förflyttningen ni vill göra
      </div>
      <div className="font-serif text-sm">
        <RikTextVisning text={text} />
      </div>
    </div>
  );
}

/**
 * Stöd i rummet: Organisationens tre klimatområden med bolagets egna mål och kommunens krav.
 * Hopfällbart, så det finns när gruppen behöver det och inte stör annars.
 */
export function KlimatkopplingKort() {
  return (
    <details className="rounded-lg border border-status-green/40 bg-status-green-bg/60 p-4">
      <summary className="flex cursor-pointer items-center gap-2 font-sans text-sm font-bold text-status-green">
        <Leaf className="h-4 w-4" />
        Hållbarhetsperspektivet, så hänger det ihop
      </summary>
      <p className="mt-2 font-serif text-sm text-muted-foreground">
        Organisationen ska halvera sin klimatpåverkan mellan 2025 och 2035. Alla mål behöver inte vara
        klimatmål, men varje mål tjänar på att prövas mot perspektivet. Titta på det område som
        ligger närmast er verksamhet.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {KLIMATOMRADEN.map((o) => (
          <div key={o.id} className="rounded-lg border border-border bg-white p-3">
            <div className="font-sans text-sm font-bold">{o.namn}</div>
            <ul className="mt-1 list-disc space-y-1 pl-4 font-serif text-xs text-muted-foreground">
              {o.allmannyttan.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <ul className="mt-2 space-y-1 font-serif text-xs">
              {o.fragor.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
