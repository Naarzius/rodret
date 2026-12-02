import { HallbarhetValjare } from "@/components/hallbarhet-valjare";
import { valFranKolumner, valTillKolumner, type HallbarhetVal } from "@/lib/hallbarhet";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText, RikTextVisning } from "@/components/rik-text";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import {
  fetchAffarsplanForAr, fetchTolkningar,
  fetchForslag, skapaForslag, uppdateraForslag, taBortForslag, type Planeringsforslag,
  type SessionLage, PAVERKAN_LABEL, FOKUS_KALLA_LABEL, type Fokusomrade,
} from "@/lib/malverkstan";
import { MalformuleringLista } from "@/components/malverkstan/malformulering-lista";
import { MalkollPanel } from "@/components/malverkstan/malkoll-panel";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { ChevronDown, Leaf, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FokusomradenKort, FokusRutor } from "@/components/malverkstan/fokusomraden-kort";
import { EnkatUnderlagRutor } from "@/components/malverkstan/enkat-underlag";
import { ErtUnderlag } from "@/components/malverkstan/ert-underlag";
import { MalRegistrering } from "@/components/mal-registrering";
import { Malformuleringsforslag } from "@/components/malverkstan/malformuleringsforslag";
import type { MalUtkast } from "@/components/mal-registrering";
import { OverforMalen } from "@/components/malverkstan/overfor-malen";
import type { Planeringssession } from "@/lib/malverkstan";

export const EGEN_PRIORITERING = "egen";

const STEG = [
  "Ta fram era fokusområden: Rodret knyter ihop allt ni gjort under dagen.",
  "Formulera de mål ni valt att lyfta, med egna ord, och koppla varje mål till ett affärsmål.",
  "Låt Rodret ge feedback på målen och för sedan över dem till Planera verksamheten.",
];

export function StegIdeer({
  sessionId,
  ar,
  anonyma,
  kanRedigera,
  userId,
  anvandarNamn,
  forvaltAffars,
  lage,
  onskatLage = null,
  nulageText = null,
  enhetNamn = "",
  session,
}: {
  sessionId: string;
  ar: number;
  anonyma: boolean;
  kanRedigera: boolean;
  userId: string;
  anvandarNamn: string;
  forvaltAffars?: string;
  lage: SessionLage;
  onskatLage?: string | null;
  nulageText?: string | null;
  enhetNamn?: string;
  session?: Planeringssession;
}) {
  const facilitator = lage === "facilitator";
  const qc = useQueryClient();
  const plan = useQuery({
    queryKey: ["malverkstan-affarsplan", ar],
    queryFn: () => fetchAffarsplanForAr(ar),
  });
  const forslag = useQuery({
    queryKey: ["malverkstan-forslag", sessionId],
    queryFn: () => fetchForslag(sessionId),
  });
  const tolkningar = useQuery({
    queryKey: ["malverkstan-tolkningar", sessionId],
    queryFn: () => fetchTolkningar(sessionId),
  });

  const omraden = plan.data?.omraden ?? [];
  const affarsmal = plan.data?.mal ?? [];

  const affarsById = useMemo(() => new Map(affarsmal.map((a) => [a.id, a])), [affarsmal]);
  const omradeById = useMemo(() => new Map(omraden.map((o) => [o.id, o])), [omraden]);

  /** Färg och namn på målområdet ett affärsmål hör till. */
  const omradeFor = (affarsId: string | null) => {
    if (!affarsId) return null;
    const o = affarsById.get(affarsId)?.malomrade_id;
    return o ? (omradeById.get(o) ?? null) : null;
  };

  const [titel, setTitel] = useState("");
  const [motivering, setMotivering] = useState("");
  const [hurVetVi, setHurVetVi] = useState("");
  const [apId, setApId] = useState<string>(forvaltAffars ?? "");
  const [busy, setBusy] = useState(false);
  const [egetOppet, setEgetOppet] = useState(Boolean(forvaltAffars));
  const [underlagOppet, setUnderlagOppet] = useState(false);
  const [redigerar, setRedigerar] = useState<string | null>(null);
  const [formular, setFormular] = useState<{ forslag?: Planeringsforslag; initial?: Partial<MalUtkast> } | null>(null);
  const [fokusUnderlag, setFokusUnderlag] = useState<Fokusomrade | null>(null);

  useEffect(() => {
    if (forvaltAffars) {
      setApId(forvaltAffars);
      setEgetOppet(true);
    }
  }, [forvaltAffars]);

  const valdaAffarsmal = useMemo(
    () =>
      (tolkningar.data ?? [])
        .filter((t) => t.paverkan === "mycket" || t.paverkan === "nagot")
        .map((t) => {
          const a = affarsById.get(t.affarsplansmal_id);
          const o = a?.malomrade_id ? omradeById.get(a.malomrade_id) : null;
          return {
            id: t.affarsplansmal_id,
            titel: a?.titel ?? "Affärsmål",
            malomrade: o?.titel ?? "",
            paverkan: PAVERKAN_LABEL[t.paverkan ?? "nagot"],
            vartVarSvar: t.vad_behover_forandras ?? "",
          };
        }),
    [tolkningar.data, affarsById, omradeById],
  );


  const spara = async () => {
    if (!titel.trim()) return toast.error("Skriv en titel på målet");
    if (!apId) return toast.error("Välj vilket affärsmål målet hör till");
    setBusy(true);
    try {
      const valt = apId;
      await skapaForslag({
        session_id: sessionId,
        affarsplansmal_id: valt,
        malomrade_id: valt ? (affarsById.get(valt)?.malomrade_id ?? null) : null,
        titel: titel.trim(),
        motivering: motivering || null,
        hur_vet_vi: hurVetVi || null,
        hallbarhet: null,
        forslagsstallare_id: userId,
        forslagsstallare_namn: anvandarNamn,
      });
      setTitel(""); setMotivering(""); setHurVetVi("");
      qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
      toast.success("Målet är inlagt");
    } catch (e) {
      toast.error("Kunde inte spara målet", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const alla = forslag.data ?? [];
  /** Mål = kopplade till ett affärsmål. Övrigt är underlag från Förflyttningen. */
  const malen = alla.filter((f) => f.affarsplansmal_id);
  const underlag = alla.filter((f) => !f.affarsplansmal_id);
  const REK_MIN = 3;
  const REK_MAX = 5;

  /** Förslag på områden att sätta mål inom, byggda av det teamet gjort tidigare. */
  const omradesForslag = useMemo(() => {
    const karta = new Map<
      string,
      { titel: string; farg: string | null; mal: typeof valdaAffarsmal; antalMal: number }
    >();
    for (const a of valdaAffarsmal) {
      const o = omradeFor(a.id);
      const nyckel = o?.id ?? "ovrigt";
      const rad = karta.get(nyckel) ?? {
        titel: o?.titel ?? "Övrigt",
        farg: o?.farg ?? null,
        mal: [] as typeof valdaAffarsmal,
        antalMal: 0,
      };
      rad.mal.push(a);
      karta.set(nyckel, rad);
    }
    for (const f of malen) {
      const o = omradeFor(f.affarsplansmal_id);
      const nyckel = o?.id ?? "ovrigt";
      const rad = karta.get(nyckel);
      if (rad) rad.antalMal += 1;
    }
    return [...karta.values()];
  }, [valdaAffarsmal, malen, omradeById, affarsById]);

  /** Öppna formuläret med rätt affärsmål förvalt. */
  const borjaMal = (affarsId: string) => {
    setApId(affarsId);
    setEgetOppet(true);
    requestAnimationFrame(() =>
      document.getElementById("eget-mal")?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  void omradesForslag; void borjaMal; void underlagOppet; void setUnderlagOppet; void egetOppet;

  return (
    <div className="space-y-10">
      <div>
        <StegIntro steg={7} />
        <MalformuleringLista />
      </div>
      {session && (
        <FokusomradenKort
          session={session}
          enhetNamn={enhetNamn}
          kanRedigera={kanRedigera}
          forflyttning={underlag.map((u) => u.titel)}
          affarsmal={valdaAffarsmal.map((a) => ({ titel: a.titel, paverkan: a.paverkan, svar: a.vartVarSvar }))}
          redo={forslag.isSuccess && tolkningar.isSuccess && plan.isSuccess}
          onVisaUnderlag={setFokusUnderlag}
        />
      )}

      {/* Sätt era mål */}
      <section className="space-y-4 rounded-2xl border border-border bg-muted/60 p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-sans text-3xl font-extrabold text-brand-red">
              Era verksamhetsmål ({malen.length})
            </h3>
            <p className="mt-1 font-sans text-sm text-muted-foreground">
              Samma registrering som i Planera verksamheten. Fokusområdena syns bredvid medan ni skriver.
              Rekommenderat {REK_MIN}-{REK_MAX} mål.
            </p>
            <p className="mt-1 font-sans text-sm text-muted-foreground">
              För varje mål svarar ni på hur det hänger ihop med klimatet och med den sociala
              hållbarheten. Svaret får vara att det inte gör det, det är ett lika bra svar.
            </p>
          </div>
          {kanRedigera && (
            <Button size="lg" onClick={() => setFormular({})}>
              <Plus className="mr-1.5 h-4 w-4" /> Registrera nytt mål
            </Button>
          )}
        </div>
        {session && kanRedigera && <Malformuleringsforslag sessionId={session.id} sparadeUtkast={malen.map((m) => m.utkast)} affarsmal={affarsmal.map((a) => ({ id: a.id, titel: a.titel, malomrade: omradeFor(a.id)?.titel ?? "" }))} onValj={(f) => {
          const a = affarsById.get(f.affarsmalId);
          setFormular({ initial: { malforslagId: f.id, titel: f.titel, beskrivning: f.beskrivning, apId: f.affarsmalId, omradeId: a?.malomrade_id ?? "" } });
        }} />}
        {malen.length > REK_MAX && (
          <p className="rounded-lg border border-border bg-muted/40 p-3 font-sans text-sm">
            Ni har {malen.length} mål. Fler än {REK_MAX} blir svårt att följa upp under året, se om
            några hör ihop och kan slås samman.
          </p>
        )}
        {malen.length === 0 ? (
          <p className="font-sans text-sm text-muted-foreground">Inga mål registrerade än.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {malen.map((f) => {
              const o = omradeFor(f.affarsplansmal_id);
              const u = f.utkast;
              return (
                <li key={f.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-sm" style={{ borderTop: `4px solid ${o?.farg ?? "hsl(var(--border))"}` }}>
                  <div className="min-w-0">
                    <div className="font-serif text-base font-semibold">{f.titel}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
                      {o && (
                        <span className="rounded-full px-2 py-0.5 font-semibold text-white" style={{ backgroundColor: o.farg ?? "#666" }}>
                          {o.titel}
                        </span>
                      )}
                      <span>{affarsById.get(f.affarsplansmal_id ?? "")?.titel ?? "Affärsmål"}</span>
                      <span>· {u?.matt?.filter((m) => m.namn.trim()).length ?? 0} nyckeltal</span>
                      <span>· {u?.aktiviteter?.filter((a) => a.titel.trim()).length ?? 0} aktiviteter</span>
                      {f.overford_mal_id && <span className="font-semibold text-status-green">· Överfört</span>}
                    </div>
                  </div>
                  {(kanRedigera || f.forslagsstallare_id === userId) && !f.overford_mal_id && (
                    <div className="flex justify-end gap-1 border-t border-border pt-3">
                      <Button variant="outline" size="sm" onClick={() => setFormular({ forslag: f })}>
                        <Pencil className="mr-1.5 h-3.5 w-3.5" /> Öppna
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Ta bort målet"
                        onClick={async () => {
                          if (!confirm(`Ta bort "${f.titel}"?`)) return;
                          await taBortForslag(f.id);
                          qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-brand-red" />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Dialog open={formular !== null} onOpenChange={(o) => !o && setFormular(null)}>
        <DialogContent className="h-[94vh] max-w-[96vw] overflow-hidden p-0 sm:max-w-[96vw]">
          <DialogHeader className="sr-only">
            <DialogTitle>Registrera verksamhetsmål</DialogTitle>
          </DialogHeader>
          <div className="grid h-full min-h-0 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
            <aside className="hidden min-h-0 overflow-y-auto border-r border-border bg-muted/30 p-4 lg:block">
              <div className="mb-3 font-sans text-lg font-bold text-brand-red">Era fokusområden</div>
              <FokusRutor fokus={session?.fokusomraden ?? []} kompakt onVisaUnderlag={setFokusUnderlag} />
              <EnkatUnderlagRutor analys={session?.hyresgast_analys} />
              {session && (
                <div className="mt-6">
                  <ErtUnderlag
                    session={session}
                    forflyttning={underlag}
                    tolkningar={tolkningar.data ?? []}
                    affarsmal={affarsmal}
                  />
                </div>
              )}
            </aside>
            <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
              {formular && session && (
                <MalRegistrering
                  key={formular.forslag?.id ?? "nytt"}
                  verkstad={{
                    sessionId,
                    enhetId: session.enhet_id,
                    delomradeId: session.delomrade_id,
                    enhetNamn,
                    ar,
                    initial: formular.initial ?? (formular.forslag
                      ? (formular.forslag.utkast ?? {
                          apId: formular.forslag.affarsplansmal_id ?? "",
                          omradeId: formular.forslag.malomrade_id ?? "",
                          titel: formular.forslag.titel,
                          hallbarhet: valFranKolumner(formular.forslag.hallbarhetsomrade_id, formular.forslag.hallbarhet, formular.forslag.hallbarhetsomrade2_id, formular.forslag.hallbarhet2),
                          beskrivning: [formular.forslag.motivering, formular.forslag.hur_vet_vi]
                            .filter(Boolean).join("\n\n"),
                        })
                      : forvaltAffars
                        ? { apId: forvaltAffars }
                        : undefined),
                    onAvbryt: () => setFormular(null),
                    forflyttning: underlag.map((u) => ({ id: u.id, titel: u.titel, beskrivning: u.motivering })),
                    anvandaForflyttning: malen
                      .filter((m) => m.id !== formular.forslag?.id)
                      .flatMap((m) => ((m.utkast as { aktiviteter?: { titel: string }[] } | null)?.aktiviteter ?? []).map((a) => a.titel)),
                    onSpara: async (u) => {
                      const falt = {
                        titel: u.titel,
                        affarsplansmal_id: u.apId || null,
                        malomrade_id: u.omradeId || null,
                        motivering: u.beskrivning || null,
                        hur_vet_vi: null,
                        hallbarhetsomrade_id: valTillKolumner(u.hallbarhet ?? []).id1,
                        hallbarhet: valTillKolumner(u.hallbarhet ?? []).b1,
                        hallbarhetsomrade2_id: valTillKolumner(u.hallbarhet ?? []).id2,
                        hallbarhet2: valTillKolumner(u.hallbarhet ?? []).b2,
                        utkast: u,
                      };
                      if (formular.forslag) await uppdateraForslag(formular.forslag.id, falt);
                      else
                        await skapaForslag({
                          session_id: sessionId,
                          ...falt,
                          forslagsstallare_id: userId,
                          forslagsstallare_namn: anvandarNamn,
                        });
                      qc.invalidateQueries({ queryKey: ["malverkstan-forslag", sessionId] });
                      toast.success(formular.forslag ? "Målet är uppdaterat" : "Målet är sparat i verkstaden");
                      setFormular(null);
                    },
                  }}
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={fokusUnderlag !== null && Boolean(session)} onOpenChange={(open) => !open && setFokusUnderlag(null)}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden p-4 sm:p-6">
          <DialogHeader className="shrink-0 pr-6 text-left">
            <DialogTitle className="break-words leading-snug">{fokusUnderlag?.titel}</DialogTitle>
            <DialogDescription>
              Det finns ingen sparad koppling till enskilda svar för det här fokusområdet. Här visas hela gruppens underlag, inte en lista över exakt vilka svar som användes.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            {(fokusUnderlag?.kallor ?? []).length > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">Angivna källor: </span>
                {fokusUnderlag?.kallor.map((k) => FOKUS_KALLA_LABEL[k]).join(", ")}
              </p>
            )}
            {session && fokusUnderlag && (
              <ErtUnderlag key={fokusUnderlag.titel} session={session} forflyttning={underlag} tolkningar={tolkningar.data ?? []} affarsmal={affarsmal} visaOriginalsvar />
            )}
          </div>
          <div className="flex shrink-0 justify-end border-t border-border pt-3">
            <Button variant="outline" onClick={() => setFokusUnderlag(null)}>Stäng underlaget</Button>
          </div>
        </DialogContent>
      </Dialog>

      {session && kanRedigera && <OverforMalen session={session} enhetNamn={enhetNamn} malen={malen} />}
    </div>
  );
}


/** Samma logik som i Registrera nytt verksamhetsmål: först målområde, sedan affärsmål. */
function OmradeOchAffarsmalVal({
  omraden,
  affarsmal,
  value,
  onChange,
}: {
  omraden: { id: string; titel: string; farg?: string | null }[];
  affarsmal: { id: string; titel: string; malomrade_id: string | null }[];
  value: string;
  onChange: (v: string) => void;
}) {
  const valtOmradeFranMal = affarsmal.find((a) => a.id === value)?.malomrade_id ?? "";
  const [omradeId, setOmradeId] = useState(valtOmradeFranMal);
  useEffect(() => {
    if (valtOmradeFranMal) setOmradeId(valtOmradeFranMal);
  }, [valtOmradeFranMal]);

  const lista = affarsmal.filter((a) => a.malomrade_id === omradeId);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <Label>1. Målområde *</Label>
        <Select
          value={omradeId}
          onValueChange={(v) => {
            setOmradeId(v);
            onChange("");
          }}
        >
          <SelectTrigger><SelectValue placeholder="Välj målområde…" /></SelectTrigger>
          <SelectContent>
            {omraden.map((o) => (
              <SelectItem key={o.id} value={o.id}>{o.titel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>2. Affärsmål *</Label>
        <Select value={value} onValueChange={onChange} disabled={!omradeId}>
          <SelectTrigger>
            <SelectValue placeholder={omradeId ? "Välj affärsmål…" : "Välj målområde först"} />
          </SelectTrigger>
          <SelectContent>
            {lista.map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.titel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function AffarsmalVal({
  omraden,
  affarsmal,
  value,
  onChange,
}: {
  omraden: { id: string; titel: string }[];
  affarsmal: { id: string; titel: string; malomrade_id: string | null }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger><SelectValue placeholder="Välj affärsmål…" /></SelectTrigger>
      <SelectContent>
        {omraden.map((o) => {
          const lista = affarsmal.filter((a) => a.malomrade_id === o.id);
          if (lista.length === 0) return null;
          return (
            <SelectGroup key={o.id}>
              <SelectLabel>{o.titel}</SelectLabel>
              {lista.map((a) => (
                <SelectItem key={a.id} value={a.id}>{a.titel}</SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function ForslagKort({
  forslag,
  omrade,
  affarsmalTitel,
  omraden,
  affarsmal,
  kanHantera,
  gorTillMal = false,
  visaMalkoll = false,
  planMal = [],
  planOmraden = [],
  enhetNamn = "",
  redigerar,
  onRedigera,
  onStang,
  onSparad,
}: {
  forslag: Planeringsforslag;
  omrade: { titel: string; farg: string | null } | null;
  affarsmalTitel: string;
  omraden: { id: string; titel: string }[];
  affarsmal: { id: string; titel: string; malomrade_id: string | null }[];
  kanHantera: boolean;
  gorTillMal?: boolean;
  visaMalkoll?: boolean;
  planMal?: {
    id: string;
    titel: string;
    malomrade_id: string | null;
    beskrivning?: string | null;
    affarsplan_text?: string | null;
    indikatorer?: string | null;
  }[];
  planOmraden?: { id: string; titel: string; beskrivning?: string | null }[];
  enhetNamn?: string;
  redigerar: boolean;
  onRedigera: () => void;
  onStang: () => void;
  onSparad: () => void;
}) {
  const [titel, setTitel] = useState(forslag.titel);
  const [motivering, setMotivering] = useState(forslag.motivering ?? "");
  const [hurVetVi, setHurVetVi] = useState(forslag.hur_vet_vi ?? "");
  const [hallbarhet, setHallbarhet] = useState(forslag.hallbarhet ?? "");
  const [hb, setHb] = useState<HallbarhetVal>(
    valFranKolumner(forslag.hallbarhetsomrade_id, forslag.hallbarhet, forslag.hallbarhetsomrade2_id, forslag.hallbarhet2),
  );
  const [apId, setApId] = useState(forslag.affarsplansmal_id ?? "");
  const [busy, setBusy] = useState(false);

  const [malkollOppen, setMalkollOppen] = useState(false);
  const [kTitel, setKTitel] = useState(forslag.titel);
  const [kMotivering, setKMotivering] = useState(forslag.motivering ?? "");
  const [kHurVetVi, setKHurVetVi] = useState(forslag.hur_vet_vi ?? "");
  const [kApId, setKApId] = useState(forslag.affarsplansmal_id ?? "");

  const valtAffars = planMal.find((a) => a.id === kApId);
  const valtOmrade = planOmraden.find(
    (o) => o.id === (valtAffars?.malomrade_id ?? forslag.malomrade_id),
  );

  const oppnaMalkoll = () => {
    setKTitel(forslag.titel);
    setKMotivering(forslag.motivering ?? "");
    setKHurVetVi(forslag.hur_vet_vi ?? "");
    setKApId(forslag.affarsplansmal_id ?? "");
    setMalkollOppen(true);
  };

  const sparaFranMalkoll = async () => {
    if (!kTitel.trim() || busy) return;
    setBusy(true);
    try {
      await uppdateraForslag(forslag.id, {
        titel: kTitel.trim() || forslag.titel,
        motivering: kMotivering || null,
        hur_vet_vi: kHurVetVi || null,
        affarsplansmal_id: kApId || null,
        malomrade_id: valtAffars?.malomrade_id ?? forslag.malomrade_id,
      });
      setMalkollOppen(false);
      toast.success("Ändringarna är sparade");
      onSparad();
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const spara = async () => {
    if (!titel.trim()) return toast.error("Titeln kan inte vara tom");
    setBusy(true);
    try {
      await uppdateraForslag(forslag.id, {
        titel: titel.trim(),
        motivering: motivering || null,
        hur_vet_vi: hurVetVi || null,
        hallbarhet: hb.length ? valTillKolumner(hb).b1 : hallbarhet || null,
        hallbarhetsomrade_id: valTillKolumner(hb).id1,
        hallbarhetsomrade2_id: valTillKolumner(hb).id2,
        hallbarhet2: valTillKolumner(hb).b2,
        affarsplansmal_id: apId || null,
        malomrade_id: apId
          ? (affarsmal.find((a) => a.id === apId)?.malomrade_id ?? null)
          : null,
      });
      toast.success("Målet är uppdaterat");
      onSparad();
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const radera = async () => {
    if (!window.confirm("Vill du ta bort målet?")) return;
    try {
      await taBortForslag(forslag.id);
      toast.success("Målet är borttaget");
      onSparad();
    } catch (e) {
      toast.error("Kunde inte ta bort", { description: e instanceof Error ? e.message : undefined });
    }
  };

  if (redigerar) {
    return (
      <div className="space-y-3 rounded-xl border border-brand-red/40 bg-card p-4">
        <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
        <RichText rows={2} value={motivering} onChange={(e) => setMotivering(e.target.value)}
          placeholder="Varför är det viktigt?" />
        <RichText rows={2} value={hurVetVi} onChange={(e) => setHurVetVi(e.target.value)}
          placeholder="Så vet vi att vi lyckats" />
        <HallbarhetValjare value={hb} onChange={setHb} />
        <div>
          <Label>Vilket affärsmål hör det till? *</Label>
          <AffarsmalVal omraden={omraden} affarsmal={affarsmal} value={apId} onChange={setApId} />
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={spara} disabled={busy}>Spara</Button>
          <Button size="sm" variant="ghost" onClick={onStang}>
            <X className="mr-1.5 h-4 w-4" />Avbryt
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border p-4"
      style={{
        backgroundColor: omrade?.farg ? `${omrade.farg}14` : undefined,
        borderColor: omrade?.farg ? `${omrade.farg}40` : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {omrade && (
              <span
                className="rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold text-white"
                style={{ backgroundColor: omrade.farg ?? "#666" }}
              >
                {omrade.titel}
              </span>
            )}
            <span className="font-hand text-xs text-muted-foreground">{affarsmalTitel}</span>
          </div>
          <div className="mt-2 font-sans font-bold">{forslag.titel}</div>
        </div>
        {kanHantera && (
          <div className="flex shrink-0 items-center gap-1">
            {gorTillMal && (
              <Button size="sm" variant="outline" onClick={onRedigera}>
                Gör till mål
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onRedigera}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" className="text-brand-red" onClick={radera}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      {forslag.motivering && (
        <div className="mt-2 font-serif text-sm text-muted-foreground">
          <RikTextVisning text={forslag.motivering} />
        </div>
      )}
      {forslag.hur_vet_vi && (
        <div className="mt-2 rounded-md bg-white/70 p-2 font-serif text-sm">
          <span className="font-hand text-muted-foreground">Så vet vi att vi lyckats: </span>
          <RikTextVisning text={forslag.hur_vet_vi} />
        </div>
      )}
      {forslag.hallbarhet && (
        <div className="mt-2 flex items-start gap-1.5 font-serif text-sm text-muted-foreground">
          <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-green" />
          <RikTextVisning text={forslag.hallbarhet} />
        </div>
      )}

      {visaMalkoll && kanHantera && (
        <div className="mt-3">
          <Button size="sm" variant="outline" onClick={oppnaMalkoll}>
            <Sparkles className="mr-1.5 h-4 w-4 text-brand-red" />
            Få feedback från Rodret
          </Button>

          <Dialog open={malkollOppen} onOpenChange={setMalkollOppen}>
            <DialogContent className="flex h-[90dvh] max-w-[min(95vw,1400px)] flex-col overflow-hidden p-4 sm:p-6">
              <DialogHeader>
                <DialogTitle>Så här tycker Rodret</DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <MalkollPanel
                titel={kTitel}
                beskrivning={kMotivering}
                hurVetVi={kHurVetVi}
                onTitel={setKTitel}
                onBeskrivning={setKMotivering}
                onHurVetVi={setKHurVetVi}
                enhetNamn={enhetNamn}
                malomrade={
                  valtOmrade
                    ? { titel: valtOmrade.titel, beskrivning: valtOmrade.beskrivning ?? "" }
                    : null
                }
                affarsmal={
                  valtAffars
                    ? {
                        titel: valtAffars.titel,
                        text: valtAffars.affarsplan_text ?? valtAffars.beskrivning ?? "",
                        indikatorer: valtAffars.indikatorer ?? "",
                      }
                    : null
                }
                allaAffarsmal={planMal.map((a) => ({
                  id: a.id,
                  titel: a.titel,
                  malomrade_titel:
                    planOmraden.find((o) => o.id === a.malomrade_id)?.titel ?? "",
                }))}
                onBytAffarsmal={setKApId}
              />
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border pt-3">
                <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => setMalkollOppen(false)}>
                  Stäng
                </Button>
                <Button className="h-auto min-h-11 whitespace-normal" disabled={busy || !kTitel.trim()} onClick={sparaFranMalkoll}>{busy ? "Sparar…" : "Spara ändringarna i verkstaden"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
