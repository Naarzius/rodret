import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Sparkles, CheckCircle2, Eye, AlertTriangle, ArrowRight, RefreshCw, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { taFramMalhelhet } from "@/lib/malhelhet.functions";
import type { HelhetAi } from "@/lib/malhelhet";
import { Button } from "@/components/ui/button";

type Svar = { resultat: HelhetAi; borttagna: number; skapad: string };

const NIVA = {
  bra: { ikon: CheckCircle2, etikett: "Ser bra ut", ram: "border-brand-teal/40 bg-brand-teal/5", text: "text-brand-teal" },
  se_over: { ikon: Eye, etikett: "Värt att se över", ram: "border-border bg-muted/40", text: "text-foreground" },
  obalans: { ikon: AlertTriangle, etikett: "Obalans", ram: "border-primary/40 bg-primary/5", text: "text-primary" },
} as const;

export function MalhelhetPanel({ ar, visaLank = true }: { ar: number; visaLank?: boolean }) {
  const qc = useQueryClient();
  const key = ["malhelhet-ai", ar];
  const { data } = useQuery<Svar | null>({ queryKey: key, queryFn: () => null, enabled: false, staleTime: Infinity, gcTime: Infinity });
  const [laddar, setLaddar] = useState(false);
  const [sparar, setSparar] = useState(false);
  const [oppen, setOppen] = useState(false);
  const { user } = useAuth();
  const sparadQ = useQuery({
    queryKey: ["malhelhet-sparad", ar],
    queryFn: async () => {
      const { data, error } = await supabase.from("malhelhet_ai_sparad").select("resultat,skapad,sparad_at").eq("ar", ar).maybeSingle();
      if (error) throw error;
      return data ? { resultat: data.resultat as unknown as HelhetAi, skapad: data.skapad, sparad_at: data.sparad_at } : null;
    },
  });
  const sparad = sparadQ.data;
  const spara = async () => {
    if (!data) return;
    setSparar(true);
    const { error } = await supabase.from("malhelhet_ai_sparad").upsert({ ar, resultat: JSON.parse(JSON.stringify(data.resultat)), skapad: data.skapad, sparad_av: user?.id ?? null, sparad_at: new Date().toISOString() });
    setSparar(false);
    if (error) return toast.error("Kunde inte spara bilden", { description: error.message });
    toast.success("Bilden är sparad", { description: "Den visas nu varje gång någon öppnar sidan." });
    qc.setQueryData(key, null);
    qc.invalidateQueries({ queryKey: ["malhelhet-sparad", ar] });
  };
  const behall = () => qc.setQueryData(key, null);
  const datum = (d: string) => new Date(d).toLocaleString("sv-SE", { dateStyle: "long", timeStyle: "short" });

  const kor = async () => {
    setLaddar(true);
    try {
      const svar = await taFramMalhelhet({ data: { ar } });
      qc.setQueryData(key, svar);
      setOppen(true);
      if (svar.borttagna) toast.info(`${svar.borttagna} påståenden togs bort eftersom deras källutdrag inte gick att hitta i underlaget.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sammanfattningen kunde inte tas fram.");
    } finally { setLaddar(false); }
  };

  const ny = data?.resultat;
  const ai = ny ?? sparad?.resultat;
  return (
    <section className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-primary" />
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 pl-7">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10"><Sparkles className="h-6 w-6 text-primary" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">AI-sammanfattning {ar}</p>
            <h2 className="text-xl font-bold">Hur ligger våra mål till?</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">AI läser alla mål mot affärsplanen, affärsmålen, målområdena, hållbarheten och de styrande dokumenten, och visar var vi är starka, tunna eller obalanserade.</p>
          </div>
        </div>
        <Button onClick={kor} disabled={laddar} size="lg" className="shrink-0">
          {ai ? <RefreshCw className="mr-2 h-4 w-4" /> : <Sparkles className="mr-2 h-4 w-4" />}
          {laddar ? "AI läser alla mål… (någon minut)" : ai ? "Ta fram ny sammanfattning" : "Ta fram sammanfattning"}
        </Button>
      </div>

      {ny ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-brand-teal/5 px-6 py-4 pl-7">
          <p className="text-sm"><span className="font-semibold">Ny sammanfattning – inte sparad ännu.</span> {sparad ? `Den sparade bilden är från ${datum(sparad.sparad_at)}.` : "Spara den så finns den kvar nästa gång."}</p>
          <div className="flex flex-wrap gap-2">
            {sparad && <Button variant="outline" onClick={behall}>Behåll den sparade</Button>}
            <Button onClick={spara} disabled={sparar}><Lock className="mr-2 h-4 w-4" />{sparar ? "Sparar…" : sparad ? "Spara den nya bilden" : "Spara bilden"}</Button>
          </div>
        </div>
      ) : sparad ? (
        <div className="flex items-center gap-2 border-t border-border bg-muted/40 px-6 py-3 pl-7 text-sm text-muted-foreground"><Lock className="h-4 w-4" />Sparad bild från {datum(sparad.sparad_at)}. Ta fram en ny sammanfattning för att jämföra och välja.</div>
      ) : null}

      {ai && (
        <button type="button" onClick={() => setOppen(!oppen)} aria-expanded={oppen} className="flex w-full items-center justify-between gap-3 border-t border-border px-6 py-3 pl-7 text-left hover:bg-muted/40">
          <span className="text-sm font-semibold">{oppen ? "Fäll ihop sammanfattningen" : ai.lage}</span>
          <span className="flex shrink-0 items-center gap-1 text-sm text-primary">{oppen ? "Dölj" : "Visa hela"}<ChevronDown className={`h-4 w-4 transition-transform ${oppen ? "rotate-180" : ""}`} /></span>
        </button>
      )}
      {ai && oppen && (
        <div className="space-y-6 border-t border-border p-6 pl-7">
          <div className="rounded-lg bg-muted/50 p-5">
            <p className="text-lg font-bold leading-snug">{ai.lage}</p>
            <p className="mt-2 text-sm leading-relaxed">{ai.sammanfattning}</p>
          </div>

          {ai.balans.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Balansen i målen</h3>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {ai.balans.map((b, i) => { const n = NIVA[b.niva]; const Ikon = n.ikon; return (
                  <li key={i} className={`rounded-lg border p-4 ${n.ram}`}>
                    <p className={`flex items-center gap-1.5 text-xs font-semibold uppercase ${n.text}`}><Ikon className="h-4 w-4" />{n.etikett}</p>
                    <p className="mt-1 font-semibold">{b.rubrik}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
                  </li>
                ); })}
              </ul>
            </div>
          )}

          {ai.rekommendationer.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Det här kan vi lyfta med enheterna</h3>
              <ol className="space-y-2">
                {ai.rekommendationer.map((r, i) => (
                  <li key={i} className="flex gap-3 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span><span className="pt-0.5">{r}</span></li>
                ))}
              </ol>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">AI visar hur planen är tänkt att bidra, inte vad som har uppnåtts. Siffrorna kommer direkt ur Rodret. Inget sparas utan att ni väljer det.</p>
            {visaLank && <Link to="/affarsplan/granskning/helhetsbild" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Se siffror och detaljer per affärsmål <ArrowRight className="h-4 w-4" /></Link>}
          </div>
        </div>
      )}
    </section>
  );
}
