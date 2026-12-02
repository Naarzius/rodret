import { useEffect, useRef, useState } from "react";
import { Stycken } from "@/components/stycken";
import { Crown } from "lucide-react";
import { FOKUSMAL_NUMMER_2027, RadighetLov } from "@/components/hallbarhet/ansvar-ruta";

function FokusKrona({ titel }: { titel: string }) {
  const nr = Number(titel.match(/^\s*(\d+)\./)?.[1]);
  if (!FOKUSMAL_NUMMER_2027.includes(nr)) return null;
  return (
    <span title="Extra fokus i affärsplanen 2027" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-amber-800">
      <Crown className="h-3.5 w-3.5" /> Fokus 2027
    </span>
  );
}
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import {
  sparaTolkning,
  PAVERKAN_LABEL,
  
  type Paverkan,
  type Planeringstolkning,
} from "@/lib/malverkstan";
import type { Affarsplansmal } from "@/lib/data";
import { aiProvaPaverkan, type PaverkanProvning } from "@/lib/ai-paverkan.functions";
import { Check, ChevronDown, HelpCircle, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

const MOTFRAGOR = [
  "Ni kanske inte äger siffran, men påverkar ni någon som gör det?",
  "Gör ni något idag som drar åt fel håll här?",
];

type Falt = "var_paverkar_vi" | "vad_gor_vi_redan" | "vad_behover_forandras";

const FRAGOR: { falt: Falt; fraga: string; hjalp: string }[] = [
  {
    falt: "vad_behover_forandras",
    fraga: "2. På vilket sätt påverkar vi det här målet?",
    hjalp: "Skriv konkret vad ni gör idag och vad ni behöver göra annorlunda.",
  },
];

const HUVUDFRAGA = FRAGOR[0]!;

const PAVERKAN_VAL: Paverkan[] = ["mycket", "nagot", "inte_alls"];

export function AffarsmalKort({
  sessionId,
  nummer,
  affarsmal,
  farg,
  tolkning,
  kanRedigera,
  enhetId,
  takNatt = false,
}: {
  sessionId: string;
  nummer: number;
  affarsmal: Affarsplansmal;
  farg: string;
  tolkning: Planeringstolkning | null;
  kanRedigera: boolean;
  enhetId?: string | null;
  takNatt?: boolean;
  onSkapaForslag?: () => void;
}) {
  const qc = useQueryClient();
  const [paverkan, setPaverkan] = useState<Paverkan | null>(tolkning?.paverkan ?? null);
  const [varden, setVarden] = useState<Record<Falt, string>>({
    var_paverkar_vi: tolkning?.var_paverkar_vi ?? "",
    vad_gor_vi_redan: tolkning?.vad_gor_vi_redan ?? "",
    vad_behover_forandras: tolkning?.vad_behover_forandras ?? "",
  });
  const [varfor, setVarfor] = useState(tolkning?.varfor_inte ?? "");
  const [prov, setProv] = useState<PaverkanProvning | null>(null);
  const [provar, setProvar] = useState(false);
  const [provFel, setProvFel] = useState<string | null>(null);
  const [sparat, setSparat] = useState(false);
  const [sparar, setSparar] = useState(false);
  const [hallbarhet, setHallbarhet] = useState<string[]>(tolkning?.hallbarhet ?? []);
  const [utfalld, setUtfalld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const varforTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const laddat = useRef(false);

  useEffect(() => {
    if (laddat.current || !tolkning) return;
    laddat.current = true;
    setPaverkan(tolkning.paverkan ?? null);
    setVarfor(tolkning.varfor_inte ?? "");
    setHallbarhet(tolkning.hallbarhet ?? []);
    setVarden({
      var_paverkar_vi: tolkning.var_paverkar_vi ?? "",
      vad_gor_vi_redan: tolkning.vad_gor_vi_redan ?? "",
      vad_behover_forandras: tolkning.vad_behover_forandras ?? "",
    });
  }, [tolkning]);

  const valjHallbarhet = async (v: string) => {
    let nya: string[];
    if (v === "ingen") nya = hallbarhet.includes("ingen") ? [] : ["ingen"];
    else {
      const utan = hallbarhet.filter((x) => x !== "ingen");
      nya = utan.includes(v) ? utan.filter((x) => x !== v) : [...utan, v];
    }
    setHallbarhet(nya);
    try {
      await sparaTolkning({
        session_id: sessionId,
        affarsplansmal_id: affarsmal.id,
        hallbarhet: nya.length ? nya : null,
      });
      qc.invalidateQueries({ queryKey: ["malverkstan-tolkningar", sessionId] });
    } catch {
      /* tyst */
    }
  };

  const andraVarfor = (v: string) => {
    setVarfor(v);
    if (varforTimer.current) clearTimeout(varforTimer.current);
    varforTimer.current = setTimeout(async () => {
      try {
        await sparaTolkning({
          session_id: sessionId,
          affarsplansmal_id: affarsmal.id,
          varfor_inte: v || null,
        });
        qc.invalidateQueries({ queryKey: ["malverkstan-tolkningar", sessionId] });
      } catch {
        /* tyst, användaren kan försöka igen */
      }
    }, 800);
  };

  const provaMotivering = async () => {
    setProvar(true);
    setProvFel(null);
    try {
      const svar = await aiProvaPaverkan({
        data: {
          malTitel: affarsmal.titel,
          malText: affarsmal.affarsplan_text ?? affarsmal.beskrivning ?? "",
          indikatorer: affarsmal.indikatorer ?? "",
          motivering: varfor,
          nulage: "",
          onskatLage: "",
        },
      });
      setProv(svar);
    } catch (e) {
      setProvFel(e instanceof Error ? e.message : "Något gick fel, försök igen.");
    } finally {
      setProvar(false);
    }
  };



  const valjPaverkan = async (v: Paverkan) => {
    const nytt = paverkan === v ? null : v;
    setPaverkan(nytt);
    try {
      await sparaTolkning({
        session_id: sessionId,
        affarsplansmal_id: affarsmal.id,
        paverkan: nytt,
      });
      qc.invalidateQueries({ queryKey: ["malverkstan-tolkningar", sessionId] });
    } catch {
      /* tyst, användaren kan försöka igen */
    }
  };

  const andra = (falt: Falt, v: string) => {
    const nya = { ...varden, [falt]: v };
    setVarden(nya);
    setSparat(false);
    setSparar(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await sparaTolkning({
          session_id: sessionId,
          affarsplansmal_id: affarsmal.id,
          var_paverkar_vi: nya.var_paverkar_vi || null,
          vad_gor_vi_redan: nya.vad_gor_vi_redan || null,
          vad_behover_forandras: nya.vad_behover_forandras || null,
        });
        setSparat(true);
        qc.invalidateQueries({ queryKey: ["malverkstan-tolkningar", sessionId] });
      } catch {
        setSparat(false);
      } finally {
        setSparar(false);
      }
    }, 800);
  };

  const text = affarsmal.affarsplan_text || affarsmal.beskrivning;
  const indikatorer = (affarsmal.indikatorer ?? "")
    .split(/\n|;/)
    .map((i) => i.trim())
    .filter(Boolean);

  // Alla mål ligger ihopfällda tills någon öppnar dem.
  if (!utfalld) {
    return (
      <button
        type="button"
        onClick={() => setUtfalld(true)}
        className="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors"
        style={{ backgroundColor: `${farg}14`, borderColor: `${farg}40` }}
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
          style={{ backgroundColor: farg }}
        >
          {nummer}
        </span>
        <span className="font-sans text-sm font-bold leading-snug">{affarsmal.titel}</span>
        <FokusKrona titel={affarsmal.titel} /><RadighetLov enhetId={enhetId} titel={affarsmal.titel} />
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {paverkan && (
            <span className="font-hand text-xs text-muted-foreground">
              {PAVERKAN_LABEL[paverkan]}
            </span>
          )}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </span>
      </button>
    );
  }

  return (
    <div
      className="rounded-xl border p-5"
      style={{ backgroundColor: `${farg}14`, borderColor: `${farg}40` }}
    >
      <button
        type="button"
        onClick={() => setUtfalld(false)}
        className="flex w-full items-start gap-3 text-left"
      >
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
          style={{ backgroundColor: farg }}
        >
          {nummer}
        </span>
        <h3 className="font-sans text-lg font-bold leading-snug">{affarsmal.titel}</h3>
        <span className="mt-1"><FokusKrona titel={affarsmal.titel} /><RadighetLov enhetId={enhetId} titel={affarsmal.titel} /></span>
        <ChevronDown className="ml-auto mt-1 h-4 w-4 shrink-0 rotate-180 text-muted-foreground" />
      </button>


      {text && (
        <Stycken className="mt-3 font-serif text-sm leading-relaxed text-muted-foreground" text={text} />
      )}

      {indikatorer.length > 0 && (
        <div className="mt-3">
          <div className="font-hand text-sm text-muted-foreground">Så mäter Organisationen detta</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {indikatorer.map((i, n) => (
              <span
                key={n}
                className="rounded-full border border-border bg-muted/50 px-2.5 py-1 font-sans text-xs"
              >
                {i}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 rounded-lg border border-border bg-card/80 p-3 shadow-sm">
        <div className="font-sans text-sm font-bold">1. Påverkar vi det här målet?</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {PAVERKAN_VAL.map((v) => {
            // Taket bromsar bara nya val, att sålla bort går alltid.
            const bromsad =
              takNatt && v !== "inte_alls" && paverkan !== "mycket" && paverkan !== "nagot";
            return (
              <button
                key={v}
                type="button"
                disabled={!kanRedigera || bromsad}
                title={bromsad ? "Ni har nått taket för antal affärsmål" : undefined}
                onClick={() => valjPaverkan(v)}
                className={cn(
                  "rounded-full border px-4 py-1.5 font-sans text-sm font-semibold transition-colors",
                  paverkan === v
                    ? "border-brand-red bg-brand-red text-white"
                    : "border-border bg-white hover:border-brand-red/40",
                  (!kanRedigera || bromsad) && "opacity-60",
                )}
              >
                {PAVERKAN_LABEL[v]}
              </button>
            );
          })}
        </div>
      </div>

      {paverkan === "inte_alls" && (
        <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-start gap-2">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
            <div>
              <div className="font-sans text-sm font-bold">Innan ni lämnar det här målet</div>
              <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">
                {MOTFRAGOR.map((f) => f).join(" ")}
              </p>
            </div>
          </div>
          <div className="mt-3">
            <Label>Varför är det inte ert?</Label>
            <RichText
              rows={2}
              value={varfor}
              disabled={!kanRedigera}
              onChange={(e) => andraVarfor(e.target.value)}
              placeholder="En mening räcker, till exempel: vi äger ingen del av inköpen."
            />
            {varfor.trim().length === 0 && (
              <p className="mt-1.5 font-hand text-sm text-muted-foreground">
                Skriv en kort motivering, så vet ni sen varför ni valde bort målet.
              </p>
            )}
          </div>

          {kanRedigera && (
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={varfor.trim().length === 0 || provar}
                onClick={provaMotivering}
              >
                {provar ? "Rodret läser…" : "Låt Rodret pröva vårt svar"}
              </Button>
              {provFel && (
                <p className="mt-2 font-serif text-sm text-brand-red">{provFel}</p>
              )}
            </div>
          )}

          {prov && (
            <div className="mt-3 rounded-lg border border-border bg-white p-3">
              <div className="font-sans text-sm font-bold">
                {prov.bedomning === "haller" ? "Det låter rimligt" : "Fundera en gång till"}
              </div>
              <p className="mt-1 font-serif text-sm leading-relaxed">{prov.svar}</p>
              {prov.foljdfragor.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {prov.foljdfragor.map((f, i) => (
                    <li key={i} className="font-serif text-sm text-muted-foreground">
                      {f}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setProv(null)}>
                  Vi står fast
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!kanRedigera}
                  onClick={() => {
                    setProv(null);
                    valjPaverkan("nagot");
                  }}
                >
                  Vi tänker om, vi påverkar indirekt
                </Button>
              </div>
            </div>
          )}
        </div>
      )}


      {(paverkan === "mycket" || paverkan === "nagot") && (
        <>
          <div className="mt-4">
            <Label>{HUVUDFRAGA.fraga}</Label>
            <p className="mb-1.5 font-serif text-xs text-muted-foreground">{HUVUDFRAGA.hjalp}</p>
            <RichText
              rows={3}
              value={varden[HUVUDFRAGA.falt]}
              disabled={!kanRedigera}
              onChange={(e) => andra(HUVUDFRAGA.falt, e.target.value)}
              placeholder="Skriv kort och konkret…"
            />
            {kanRedigera && (sparar || sparat) && (
              <p className="mt-1.5 flex items-center gap-1 font-sans text-xs text-muted-foreground">
                <Check className="h-3.5 w-3.5 text-status-green" />
                {sparar ? "Sparas automatiskt…" : "Sparat"}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
