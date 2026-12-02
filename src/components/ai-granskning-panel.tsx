import { useEffect, useState } from "react";
import { Stycken } from "@/components/stycken";
import { useServerFn } from "@tanstack/react-start";
import { aiGranskaMal, type AiGranskningResult } from "@/lib/ai-granskning.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, AlertTriangle, CheckCircle2, XCircle, Loader2, Star, MessageCircleQuestion, Copy, Mail, Send } from "lucide-react";
import { toast } from "sonner";

type Props = {
  malId: string;
  titel: string;
  beskrivning: string | null;
  agare: string | null;
  enhet: string | null;
  malomrade: { titel: string; beskrivning: string | null } | null;
  affarsmal: { titel: string; beskrivning: string | null } | null;
  matt: { namn: string; enhet_text: string | null; malvarde: number | string | null }[];
  aktiviteter: { titel: string; beskrivning: string | null; ansvarig: string | null; deadline: string | null }[];
  onSent?: () => void;
};

function StarRow({ n }: { n: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i <= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
        />
      ))}
    </div>
  );
}

function RekBadge({ rek }: { rek: "godkann" | "justera" | "avvisa" }) {
  if (rek === "godkann")
    return (
      <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300">
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Klart att godkänna
      </Badge>
    );
  if (rek === "avvisa")
    return (
      <Badge className="bg-red-100 text-red-900 border-red-300">
        <XCircle className="mr-1 h-3 w-3" />
        Bör avvisas
      </Badge>
    );
  return (
    <Badge className="bg-amber-100 text-amber-900 border-amber-300">
      <AlertTriangle className="mr-1 h-3 w-3" />
      Bör justeras
    </Badge>
  );
}

export function AiGranskningPanel(props: Props) {
  const kor = useServerFn(aiGranskaMal);
  const { user } = useAuth();
  const [result, setResult] = useState<AiGranskningResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [meddelande, setMeddelande] = useState("");
  const [kopierat, setKopierat] = useState(false);
  const [skickar, setSkickar] = useState(false);
  const [skickat, setSkickat] = useState(false);


  useEffect(() => {
    if (result?.meddelande_till_chefen) {
      setMeddelande(result.meddelande_till_chefen);
      setKopierat(false);
    }
  }, [result]);

  const start = async () => {
    setBusy(true);
    try {
      const data = await kor({
        data: {
          titel: props.titel,
          beskrivning: props.beskrivning ?? "",
          agare: props.agare ?? "",
          enhet: props.enhet ?? "",
          malomrade: props.malomrade,
          affarsmal: props.affarsmal,
          matt: props.matt.map((m) => ({ namn: m.namn, enhet: m.enhet_text, malvarde: m.malvarde })),
          aktiviteter: props.aktiviteter,
        },
      });
      setResult(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "AI-granskningen misslyckades";
      toast.error("Kunde inte köra AI-granskning", { description: msg });
    } finally {
      setBusy(false);
    }
  };

  const kopieraText = async () => {
    if (!meddelande.trim()) return;
    try {
      await navigator.clipboard.writeText(meddelande);
      setKopierat(true);
      toast.success("Meddelandet är kopierat", {
        description: "Klistra in i dialogrutan med chefen.",
      });
      setTimeout(() => setKopierat(false), 2500);
    } catch {
      toast.error("Kunde inte kopiera texten");
    }
  };

  const skickaTillChef = async () => {
    if (!meddelande.trim()) return;
    if (!user?.id) return toast.error("Du måste vara inloggad");
    setSkickar(true);
    const { error } = await supabase.from("mal_kommentar").insert({
      mal_id: props.malId,
      forfattare_id: user.id,
      typ: "kommentar",
      meddelande: meddelande.trim(),
    });
    setSkickar(false);
    if (error) return toast.error("Kunde inte skicka", { description: error.message });
    setSkickat(true);
    toast.success("Skickat till chefen", { description: "Meddelandet ligger nu i dialogen." });
    props.onSent?.();
    setTimeout(() => setSkickat(false), 3000);
  };


  return (
    <Card className="border-brand-teal/40 bg-gradient-to-br from-white to-brand-teal/5">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-teal" />
          <CardTitle className="text-base">AI-granskare</CardTitle>
          <span className="ml-auto text-[10px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
            Beslutsstöd
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!result && !busy && (
          <>
            <p className="font-serif text-sm text-muted-foreground">
              Låt AI läsa målet och ge målgranskarna ett snabbt beslutsunderlag: helhetsbetyg,
              styrkor och svagheter, förslag på nyckeltal och aktiviteter samt frågor att skicka till chefen.
            </p>
            <Button onClick={start} className="w-full bg-brand-teal hover:bg-brand-teal/90">
              <Sparkles className="mr-1.5 h-4 w-4" /> Kör AI-granskning
            </Button>
          </>
        )}
        {busy && (
          <div className="flex items-center gap-2 rounded-md border border-dashed border-brand-teal/40 bg-white/50 p-4 text-sm">
            <Loader2 className="h-4 w-4 animate-spin text-brand-teal" />
            AI analyserar målet…
          </div>
        )}
        {result && !busy && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-white p-3">
              <div>
                <div className="text-[10px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
                  Helhetsbetyg
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="font-sans text-2xl font-extrabold leading-none">{result.betyg}</span>
                  <span className="text-xs text-muted-foreground">/ 5</span>
                  <StarRow n={result.betyg} />
                </div>
              </div>
              <RekBadge rek={result.rekommendation} />
            </div>

            <p className="rounded-md border border-brand-teal/30 bg-brand-teal/5 p-3 font-serif text-sm leading-relaxed">
              {result.sammanfattning}
            </p>

            <Delomrade titel="Formulering (SMART)" b={result.formulering.betyg} k={result.formulering.kommentar} />
            <Delomrade titel="Koppling till affärsplanen" b={result.koppling.betyg} k={result.koppling.kommentar} />
            <Delomrade
              titel="Nyckeltal"
              b={result.nyckeltal.betyg}
              k={result.nyckeltal.kommentar}
              forslag={result.nyckeltal.forslag.map(
                (f) => `${f.namn} – ${f.enhet}${f.malvarde ? ` (mål: ${f.malvarde})` : ""}`,
              )}
            />
            <Delomrade
              titel="Aktiviteter"
              b={result.aktiviteter.betyg}
              k={result.aktiviteter.kommentar}
              forslag={result.aktiviteter.forslag}
            />

            {result.fragor_till_chefen.length > 0 && (
              <div className="rounded-md border border-border bg-white p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
                  <MessageCircleQuestion className="h-3 w-3" /> Frågor att ta upp med chefen
                </div>
                <ul className="ml-4 list-disc space-y-1 font-serif text-sm">
                  {result.fragor_till_chefen.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-md border border-brand-red/30 bg-white p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
                <Mail className="h-3 w-3" /> Meddelande till chefen
                <span className="ml-auto rounded bg-brand-teal/10 px-1.5 py-0.5 text-[9px] font-semibold text-brand-teal">
                  AI-utkast
                </span>
              </div>
              <p className="mb-2 text-[11px] italic text-muted-foreground">
                Redigera texten om du vill, kopiera den och klistra in i dialogrutan med chefen.
              </p>
              <Textarea
                rows={7}
                value={meddelande}
                onChange={(e) => {
                  setMeddelande(e.target.value);
                  setKopierat(false);
                }}
                className="font-serif text-sm"
              />
              <div className="mt-2 space-y-2">
                <Button
                  size="sm"
                  onClick={skickaTillChef}
                  disabled={skickar || !meddelande.trim()}
                  className="w-full bg-brand-teal hover:bg-brand-teal/90"
                >
                  {skickar ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : skickat ? (
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  ) : (
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {skickat ? "Skickat till chefen" : "Skicka till chefen i dialogen"}
                </Button>
                <div className="flex items-center justify-end gap-2">
                  {kopierat && (
                    <span className="mr-auto inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Kopierat
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={kopieraText}
                    disabled={!meddelande.trim()}
                  >
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Kopiera text
                  </Button>
                </div>
              </div>

            </div>


            <Button variant="outline" size="sm" onClick={start} className="w-full">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Kör igen
            </Button>
            <p className="text-[10px] italic text-muted-foreground">
              AI-genererad bedömning som stöd – det slutgiltiga beslutet fattas alltid av målgranskarna.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Delomrade({ titel, b, k, forslag }: { titel: string; b: number; k: string; forslag?: string[] }) {
  return (
    <div className="rounded-md border border-border bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="font-sans text-sm font-semibold">{titel}</div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold">{b}/5</span>
          <StarRow n={b} />
        </div>
      </div>
      <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={k} />
      {forslag && forslag.length > 0 && (
        <>
          <div className="mt-2 text-[10px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">
            AI:s förslag
          </div>
          <ul className="ml-4 mt-0.5 list-disc space-y-0.5 font-serif text-xs">
            {forslag.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
