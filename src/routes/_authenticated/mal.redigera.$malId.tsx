import { Textarea } from "@/components/ui/textarea";
import { kanAndraMal, inskickningsPatch } from "@/lib/mal-redigering";
import { MalDialogSpalt } from "@/components/mal-dialog-spalt";
import { AktivitetslistaFormular } from "@/components/aktivitetslista-formular";
import { rikTextTillPlain } from "@/lib/rik-text";
import { normaliseraMatt, tolkaTal, europeisktTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { DelomradeValjare } from "@/components/delomrade-valjare";
import { HallbarhetValjare } from "@/components/hallbarhet-valjare";
import { HallbarhetsbidragForslag } from "@/components/hallbarhetsbidrag-forslag";
import { HallbarhetAndraTanke } from "@/components/hallbarhet-andra-tanke";
import { valFranKolumner, valTillKolumner, type HallbarhetVal } from "@/lib/hallbarhet";
import { OmradesprofilKort } from "@/components/omradesprofil-kort";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageContent } from "@/components/page-header";
import {
  fetchAffarsplansmal,
  fetchMalomraden,
  fetchOrganisationsenheter,
  fetchProcesser,
  fetchProfiler,
  fetchVerksamhetsmalById,
  fetchMattForMal,
  fetchAktiviteterForMal,
  fetchMalAnsvariga,
  fetchMalProcesser,
  saveMalAnsvariga,
  PROCESS_KATEGORI_LABEL,
  type MalAnsvarigVal,
} from "@/lib/data";
import { MalAnsvarigaPicker } from "@/components/mal-ansvariga-picker";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";
import { aktivitetsansvar } from "@/lib/aktivitetsansvar";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Save, Send, Check, Compass, Target, Gauge, ListChecks,
  Plus, Trash2, ChevronDown, ClipboardCheck,
} from "lucide-react";
import { BerorAvenOmraden } from "@/components/beror-aven-omraden";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/mal/redigera/$malId")({
  validateSearch: (s: Record<string, unknown>): { steg?: string } =>
    typeof s.steg === "string" ? { steg: s.steg } : {},
  component: RedigeraMal,
  head: () => ({
    meta: [
      { title: "Redigera verksamhetsmål · Rodret" },
      { name: "description", content: "Gå igenom och ändra målets alla fält – målområde, affärsmål, beskrivning, nyckeltal och aktiviteter." },
      { property: "og:title", content: "Redigera verksamhetsmål · Rodret" },
      { property: "og:description", content: "Ändra ditt verksamhetsmål och skicka in det för granskning." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type MattDraft = { id?: string; namn: string; enhet_text: string; malvarde: string; utgangsvarde: string; kommentar?: string };
type AktivitetDraft = { sparad?: boolean; medverkande_user_ids?: string[]; hela_teamet?: boolean; id?: string; titel: string; beskrivning: string; ansvarig: string; ansvarig_user_id?: string | null; deadline: string };

const ENHET_VAL: { value: string; label: string }[] = [
  { value: "%", label: "% (procent)" },
  { value: "st", label: "st (antal)" },
  { value: "kr", label: "kr" },
  { value: "tkr", label: "tkr" },
  { value: "mnkr", label: "mnkr" },
  { value: "index", label: "Index (t.ex. NKI/NMI)" },
  { value: "betyg", label: "Betyg (skala)" },
  { value: "dagar", label: "Dagar" },
  { value: "timmar", label: "Timmar" },
  { value: "kWh", label: "kWh" },
  { value: "kWh/m²", label: "kWh/m²" },
  { value: "m²", label: "m²" },
  { value: "ton", label: "Ton" },
  { value: "kg", label: "kg" },
  { value: "andel", label: "Andel (0–1)" },
];

const STEPS = [
  { key: "omrade", label: "Målområde", icon: Compass },
  { key: "affars", label: "Affärsmål", icon: Target },
  { key: "mal", label: "Målet", icon: Target },
  { key: "matt", label: "Nyckeltal", icon: Gauge },
  { key: "akt", label: "Aktiviteter", icon: ListChecks },
  { key: "klar", label: "Granska & spara", icon: ClipboardCheck },
] as const;

function RedigeraMal() {
  const { malId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const perm = usePermissions();

  const mal = useQuery({ queryKey: ["mal", malId], queryFn: () => fetchVerksamhetsmalById(malId) });
  const mattQ = useQuery({ queryKey: ["matt", malId], queryFn: () => fetchMattForMal(malId) });
  const aktQ = useQuery({ queryKey: ["aktivitet", malId], queryFn: () => fetchAktiviteterForMal(malId) });
  const malProcQ = useQuery({ queryKey: ["mal-process", malId], queryFn: () => fetchMalProcesser(malId) });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const processer = useQuery({ queryKey: ["processer"], queryFn: fetchProcesser });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const ansvarigaQ = useQuery({
    queryKey: ["mal-ansvariga", malId],
    queryFn: () => fetchMalAnsvariga(malId),
  });

  const ar = mal.data?.ar ?? 2026;
  const omraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar), enabled: !!mal.data });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar), enabled: !!mal.data });

  const { steg: startSteg } = Route.useSearch();
  const [step, setStep] = useState(() => startSteg === "hallbarhet" ? 2 : Math.max(0, STEPS.findIndex((s) => s.key === startSteg)));
  const [laddat, setLaddat] = useState(false);
  const hallbarhetRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!laddat || startSteg !== "hallbarhet" || step !== 2) return;
    const frame = requestAnimationFrame(() => {
      hallbarhetRef.current?.scrollIntoView({ block: "center" });
      hallbarhetRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [laddat, startSteg, step]);
  const [omradeId, setOmradeId] = useState("");
  const [apId, setApId] = useState("");
  const [berorIds, setBerorIds] = useState<string[]>([]);
  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [enhetId, setEnhetId] = useState("");
  const [delomradeId, setDelomradeId] = useState("");
  const [hb, setHb] = useState<HallbarhetVal>([]);
  const [hbSvar, setHbSvar] = useState<boolean | null>(null);
  const [hbNejOppen, setHbNejOppen] = useState(false);
  const [ansvariga, setAnsvariga] = useState<MalAnsvarigVal[]>([]);
  const [processIds, setProcessIds] = useState<Set<string>>(new Set());
  const [matt, setMatt] = useState<MattDraft[]>([]);
  const [aktiviteter, setAktiviteter] = useState<AktivitetDraft[]>([]);
  const [borttagnaMatt, setBorttagnaMatt] = useState<string[]>([]);
  const [borttagnaAkt, setBorttagnaAkt] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  // Fyll formuläret när all data laddats
  useEffect(() => {
    if (laddat) return;
    if (!mal.data || !mattQ.data || !aktQ.data || !malProcQ.data || !affars.data) return;
    if (!ansvarigaQ.data) return;
    setTitel(mal.data.titel);
    setBeskrivning(mal.data.beskrivning ?? "");
    setEnhetId(mal.data.enhet_id);
    setDelomradeId(mal.data.delomrade_id ?? "");
    setHbSvar(mal.data.har_hallbarhet ? true : mal.data.hallbarhet_besvarad ? false : null);
    setHb(valFranKolumner(mal.data.hallbarhetsomrade_id, mal.data.hallbarhet_bidrag, mal.data.hallbarhetsomrade2_id, mal.data.hallbarhet_bidrag2));
    setAnsvariga(
      ansvarigaQ.data.map((a) => ({ user_id: a.user_id, huvudansvarig: a.huvudansvarig })),
    );
    setApId(mal.data.affarsplansmal_id ?? "");
    setBerorIds(mal.data.beror_malomrade_ids ?? []);
    const a = affars.data.find((x) => x.id === mal.data?.affarsplansmal_id);
    setOmradeId(a?.malomrade_id ?? "");
    setMatt(
      mattQ.data.map((m) => ({
        id: m.id,
        namn: m.namn,
        enhet_text: m.enhet_text ?? "",
        malvarde: europeisktTal(m.malvarde),
        utgangsvarde: (m as { utgangsvarde?: number | null }).utgangsvarde != null
          ? europeisktTal((m as { utgangsvarde?: number | null }).utgangsvarde) : "",
        kommentar: (m as { kommentar?: string | null }).kommentar ?? "",
      })),
    );
    setAktiviteter(
      aktQ.data.map((x) => ({
        id: x.id,
        titel: x.titel,
        beskrivning: x.beskrivning ?? "",
        ansvarig: x.ansvarig ?? "",
        ansvarig_user_id: x.ansvarig_user_id ?? null,
        medverkande_user_ids: x.medverkande_user_ids ?? [],
        hela_teamet: x.hela_teamet ?? false,
        deadline: x.deadline ?? "",
      })),
    );
    setProcessIds(new Set(malProcQ.data.map((p) => p.process_id)));
    setLaddat(true);
  }, [laddat, mal.data, mattQ.data, aktQ.data, malProcQ.data, affars.data]);

  const valjbara = sorteraHierarkiskt((orgs.data ?? []).filter((o) => perm.kanSkapaMalPaEnhet(o.id)));
  const affarsForOmrade = useMemo(
    () => (affars.data ?? []).filter((a) => a.malomrade_id === omradeId),
    [affars.data, omradeId],
  );
  const valtOmrade = omraden.data?.find((o) => o.id === omradeId);
  const valtAffars = affars.data?.find((a) => a.id === apId);

  const processerByKat = useMemo(() => {
    const g: Record<string, { id: string; namn: string; kategori: string }[]> = {
      ledning: [], affars: [], stod: [], ovrig: [],
    };
    for (const p of processer.data ?? []) g[p.kategori].push(p);
    return g;
  }, [processer.data]);

  const toggleProcess = (id: string) => {
    const next = new Set(processIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setProcessIds(next);
  };

  const canNext = () => {
    if (step === 0) return !!omradeId;
    if (step === 1) return !!apId;
    if (step === 2) return !!titel.trim() && !!enhetId;
    return true;
  };

  const spara = async (skickaIn: boolean) => {
    if (hbNejOppen) { toast.info("Ta ställning till hållbarhetsperspektivet", { description: "Välj Behåll Nej eller Ändra till Ja innan du sparar." }); setStep(2); return; }
    if (!titel.trim() || !enhetId) return toast.error("Titel och enhet krävs");
    if (!mal.data || !kanAndraMal(mal.data.status, !!mal.data.avslutad_at, perm.kanRedigeraMalI(mal.data.enhet_id, mal.data.delomrade_id)) || !perm.kanRedigeraMalI(mal.data.enhet_id, mal.data.delomrade_id) || !perm.kanRedigeraMalI(enhetId, delomradeId)) return toast.error("Du saknar rätt att redigera detta mål.");
    if (hbSvar === true && (!hb.length || hb.some((v) => !v.bidrag.trim()))) { toast.info("Komplettera hållbarhetsperspektivet", { description: "Välj område och beskriv hur målet bidrar." }); setStep(2); return; }
    let sparMatt: MattDraft[];
    try { sparMatt = normaliseraMatt(matt); } catch { toast.info("Kontrollera nyckeltalens värden", { description: TALHJALP, duration: 10000 }); setStep(3); return; }
    setBusy(true);
    try {
      const patch: {
        titel: string; beskrivning: string | null; enhet_id: string; delomrade_id: string | null;
        affarsplansmal_id: string | null; beror_malomrade_ids: string[]; agare: string | null;
        hallbarhetsomrade_id: string | null; hallbarhet_bidrag: string | null; hallbarhetsomrade2_id: string | null; hallbarhet_bidrag2: string | null; har_hallbarhet?: boolean; hallbarhet_besvarad?: boolean;
        status?: "inskickad"; inskickad_at?: string;
      } = {
        titel: titel.trim(),
        beskrivning: beskrivning.trim() || null,
        enhet_id: enhetId,
        delomrade_id: delomradeId || null,
        affarsplansmal_id: apId || null,
        beror_malomrade_ids: berorIds.filter((x) => x !== omradeId),
        hallbarhetsomrade_id: valTillKolumner(hb).id1,
        hallbarhet_bidrag: valTillKolumner(hb).b1,
        hallbarhetsomrade2_id: valTillKolumner(hb).id2,
        hallbarhet_bidrag2: valTillKolumner(hb).b2,
        ...(hbSvar !== null ? { har_hallbarhet: hbSvar, hallbarhet_besvarad: true } : {}),
        agare: (() => {
          const huvud = ansvariga.find((a) => a.huvudansvarig) ?? ansvariga[0];
          const p = huvud ? profiler.data?.find((x) => x.id === huvud.user_id) : undefined;
          return p?.namn || p?.epost || null;
        })(),
      };
      const inskickning = inskickningsPatch(mal.data.status, skickaIn, new Date().toISOString());
      const nyInskickning = inskickning.status === "inskickad";
      if (nyInskickning) {
        Object.assign(patch, inskickning);
      }
      const { error } = await supabase.from("verksamhetsmal").update(patch).eq("id", malId).eq("updated_at", mal.data.updated_at).select("id").single();
      if (error) throw error;
      await saveMalAnsvariga(malId, ansvariga);

      // Processer: ersätt kopplingarna
      await kravSparande(supabase.from("mal_process").delete().eq("mal_id", malId));
      if (processIds.size > 0) {
        await kravSparande(supabase.from("mal_process").insert(
          Array.from(processIds).map((pid) => ({ mal_id: malId, process_id: pid })),
        ));
      }

      // Nyckeltal
      if (borttagnaMatt.length) await kravSparande(supabase.from("matt").delete().in("id", borttagnaMatt));
      const giltigaMatt = sparMatt.filter((m) => m.namn.trim());
      for (let i = 0; i < giltigaMatt.length; i++) {
        const m = giltigaMatt[i];
        const rad = {
          mal_id: malId,
          namn: m.namn.trim(),
          enhet_text: m.enhet_text.trim() || null,
          malvarde: tolkaTal(m.malvarde),
          utgangsvarde: tolkaTal(m.utgangsvarde),
          kommentar: m.kommentar?.trim() || null,
          sortering: i,
        };
        if (m.id) await kravSparande(supabase.from("matt").update(rad).eq("id", m.id));
        else await kravSparande(supabase.from("matt").insert(rad));
      }

      // Aktiviteter
      if (borttagnaAkt.length) await kravSparande(supabase.from("aktivitet").delete().in("id", borttagnaAkt));
      for (const a of aktiviteter.filter((x) => x.titel.trim())) {
        const rad = {
          mal_id: malId,
          titel: a.titel.trim(),
          beskrivning: a.beskrivning.trim() || null,
          ...aktivitetsansvar(a),
          medverkande_user_ids: a.hela_teamet ? [] : medverkandeIds(a.medverkande_user_ids, a.ansvarig_user_id),
          hela_teamet: a.hela_teamet ?? false,
          deadline: a.deadline || null,
        };
        if (a.id) await kravSparande(supabase.from("aktivitet").update(rad).eq("id", a.id));
        else await kravSparande(supabase.from("aktivitet").insert({ ...rad, status: "ej_pabörjad" as const }));
      }

      if (nyInskickning && user) {
        await supabase.from("mal_kommentar").insert({
          mal_id: malId,
          forfattare_id: user.id,
          forfattare_namn: (user.user_metadata as { namn?: string })?.namn ?? user.email ?? null,
          typ: "inskickad",
          meddelande: "Målet har uppdaterats och skickats in för granskning.",
        });
      }

      await qc.invalidateQueries();
      toast.success(skickaIn ? "Ändringarna är inskickade för granskning" : "Ändringarna är sparade");
      navigate({ to: "/mal/$malId", params: { malId } });
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  if (mal.isLoading || !laddat) {
    return (
      <PageContent>
        <p className="font-serif text-muted-foreground">Laddar målet…</p>
      </PageContent>
    );
  }
  if (!mal.data) {
    return (
      <PageContent>
        <p className="font-serif text-muted-foreground">Målet hittades inte.</p>
      </PageContent>
    );
  }

  if (!kanAndraMal(mal.data.status, !!mal.data.avslutad_at, perm.kanRedigeraMalI(mal.data.enhet_id, mal.data.delomrade_id))) {
    return <PageContent><h1 className="text-xl font-bold">Målet kan inte redigeras</h1><p className="mt-2 text-muted-foreground">Du behöver rätt att redigera målet, och målet får inte vara avslutat.</p><Button variant="outline" asChild className="mt-4"><Link to="/mal/$malId" params={{ malId }}>Tillbaka till målet</Link></Button></PageContent>;
  }

  const sistaSteget = step === STEPS.length - 1;
  const kanSpara = !busy && !hbNejOppen && !!titel.trim() && !!enhetId;
  const redanInskickad = (mal.data.status as string) === "inskickad";
  const redanGodkand = mal.data.status === "godkand";

  return (
    <>
      <PageHeader
        eyebrow="Planera din verksamhet"
        title="Redigera verksamhetsmålet"
        description="Gå igenom samma steg som vid registreringen och ändra det du vill. Spara ändringarna eller skicka in målet för granskning."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/mal/$malId" params={{ malId }}>
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Tillbaka till målet
            </Link>
          </Button>
        }
      />
      <PageContent>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
        <div className="mb-3 rounded-lg border border-brand-red/30 bg-brand-red/5 px-4 py-3 text-sm">
          <p className="font-sans font-semibold text-foreground">Välj vad du vill ändra</p>
          <p className="text-muted-foreground">
            Klicka på ett steg nedan – till exempel <strong>Målet</strong> för att ändra formuleringen eller <strong>Aktiviteter</strong> för att ändra aktiviteterna. Du kan också gå steg för steg med knappen <strong>Nästa</strong> längst ner.
          </p>
        </div>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = i === step;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  active ? "border-brand-red bg-brand-red text-white" : "border-border bg-white text-muted-foreground hover:border-brand-red/40",
                )}
              >
                <span className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                  active ? "bg-white text-brand-red" : "bg-muted",
                )}>
                  {i + 1}
                </span>
                <Icon className="h-4 w-4" />
                <span className="font-sans font-semibold">{s.label}</span>
              </button>
            );
          })}
        </div>

        <Card className="border-border/70">
          <CardContent className="space-y-5 p-6">
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 1 · Målområde</h2>
                  <p className="text-sm text-muted-foreground">Vilket målområde i affärsplanen tillhör målet?</p>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {(omraden.data ?? []).map((o) => {
                    const on = o.id === omradeId;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => { setOmradeId(o.id); if (valtAffars?.malomrade_id !== o.id) setApId(""); }}
                        className={cn(
                          "flex h-full flex-col rounded-xl border p-4 text-left transition-all",
                          on ? "border-brand-red bg-brand-red/5 ring-2 ring-brand-red/30" : "border-border bg-white hover:border-brand-red/40",
                        )}
                      >
                        <div className="mb-2 flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: o.farg ?? "#c8102e" }} />
                          <span className="font-sans text-base font-bold">{o.titel}</span>
                        </div>
                        {o.beskrivning && (
                          <p className="font-serif text-sm leading-relaxed text-muted-foreground">{rikTextTillPlain(o.beskrivning)}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
                <BerorAvenOmraden omraden={omraden.data ?? []} huvudId={omradeId} valda={berorIds} onChange={setBerorIds} />
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 2 · Affärsmål</h2>
                  <p className="text-sm text-muted-foreground">Vilket affärsmål stödjer ditt verksamhetsmål?</p>
                </div>
                <div className="grid gap-2">
                  {affarsForOmrade.length === 0 && (
                    <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                      Inga affärsmål registrerade för detta målområde ännu.
                    </p>
                  )}
                  {affarsForOmrade.map((a) => {
                    const on = a.id === apId;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setApId(a.id)}
                        className={cn(
                          "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                          on ? "border-brand-red bg-brand-red/5" : "border-border bg-white hover:border-brand-red/40",
                        )}
                      >
                        <span className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                          on ? "border-brand-red bg-brand-red text-white" : "border-border",
                        )}>
                          {on && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-sans font-semibold">{a.titel}</div>
                          {a.beskrivning && (
                            <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">{rikTextTillPlain(a.beskrivning)}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 3 · Målet</h2>
                  <p className="text-sm text-muted-foreground">Titel, beskrivning, enhet, ägare och kopplade processer.</p>
                </div>
                <div>
                  <Label>Titel *</Label>
                  <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
                </div>
                <div>
                  <Label>Beskrivning</Label>
                  <RichText rows={3} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
                </div>
                <section ref={hallbarhetRef} tabIndex={-1} aria-label="Hållbarhetsperspektiv" className="scroll-mt-24 space-y-3 border-l-4 border-brand-teal bg-muted/30 p-4 focus-visible:outline-2 focus-visible:outline-brand-teal">
                  <h3 className="text-sm font-semibold">Har målet ett hållbarhetsperspektiv?</h3>
                  <div className="flex gap-2" role="radiogroup" aria-label="Har målet ett hållbarhetsperspektiv?">
                    <Button type="button" size="sm" role="radio" aria-checked={hbSvar === true} variant={hbSvar === true ? "default" : "outline"} onClick={() => { setHbNejOppen(false); setHbSvar(true); }}>Ja</Button>
                    <Button type="button" size="sm" role="radio" aria-checked={hbSvar === false} variant={hbSvar === false ? "default" : "outline"} onClick={() => setHbNejOppen(true)}>Nej</Button>
                  </div>
                  {hbNejOppen && <HallbarhetAndraTanke malId={malId} utkast={{ titel, beskrivning, aktiviteter: aktiviteter.map((a) => ({ titel: a.titel, beskrivning: a.beskrivning })) }} onNej={() => { setHbSvar(false); setHb([]); setHbNejOppen(false); }} onJa={(result) => { setHbSvar(true); setHbNejOppen(false); if (result?.omradeId) setHb((prev) => prev.some((v) => v.id === result.omradeId) ? prev : [...prev, { id: result.omradeId ?? "", bidrag: result.forslag }]); }} />}
                  {hbSvar && <><HallbarhetValjare value={hb} onChange={setHb} />{hb.map((v, i) => <div className="space-y-2" key={v.id}><label className="block space-y-1"><span className="text-sm">Hur bidrar målet till området?</span><RichText rows={3} value={v.bidrag} onChange={(e) => setHb(hb.map((x, j) => j === i ? { ...x, bidrag: e.target.value } : x))} /></label><HallbarhetsbidragForslag malId={malId} omradeId={v.id} utkast={{ titel, beskrivning, aktiviteter: aktiviteter.map((a) => ({ titel: a.titel, beskrivning: a.beskrivning })) }} onVal={(bidrag) => setHb((prev) => prev.map((x) => x.id === v.id ? { ...x, bidrag } : x))} /></div>)}</>}
                </section>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label>Enhet *</Label>
                    {perm.kanRedigeraMal(mal.data.enhet_id)
                      ? <EnhetTreeSelect enheter={valjbara} value={enhetId} onChange={setEnhetId} />
                      : <p className="mt-2 text-sm font-semibold">{orgs.data?.find((o) => o.id === enhetId)?.namn}</p>}
                  </div>
                  {perm.kanRedigeraMal(mal.data.enhet_id) && <DelomradeValjare enhetId={enhetId} value={delomradeId} onChange={setDelomradeId} />}
                  <div>
                    <Label>Ansvariga</Label>
                    <p className="mb-1.5 text-xs text-muted-foreground">
                      En eller flera användare. Kronan markerar huvudansvarig.
                    </p>
                    <MalAnsvarigaPicker value={ansvariga} onChange={setAnsvariga} enhetId={enhetId || null} />
                  </div>
                  {false && (<div>
                    <Label>Kopplade processer</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-between font-normal">
                          <span className="truncate">
                            {processIds.size === 0 ? "Välj processer…" : `${processIds.size} valda`}
                          </span>
                          <ChevronDown className="ml-2 h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[320px] p-0" align="start">
                        <div className="max-h-[320px] overflow-y-auto p-2">
                          {(["ledning", "affars", "stod", "ovrig"] as const).map((kat) => {
                            const list = processerByKat[kat] ?? [];
                            if (!list.length) return null;
                            return (
                              <div key={kat} className="mb-2">
                                <div className="px-2 py-1 font-sans text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                  {PROCESS_KATEGORI_LABEL[kat]}
                                </div>
                                {list.map((p) => (
                                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-muted">
                                    <Checkbox checked={processIds.has(p.id)} onCheckedChange={() => toggleProcess(p.id)} />
                                    <span className="text-sm">{p.namn}</span>
                                  </label>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>)}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 4 · Nyckeltal</h2>
                  <p className="text-sm text-muted-foreground">Ändra, lägg till eller ta bort de mätetal som visar att målet nås.</p>
                </div>
                <div className="space-y-3">
                  {matt.map((m, i) => {
                    const upd = (p: Partial<MattDraft>) =>
                      setMatt(matt.map((x, j) => (j === i ? { ...x, ...p } : x)));
                    const isCustom = !!m.enhet_text.trim() && !ENHET_VAL.some((e) => e.value === m.enhet_text);
                    return (
                      <div key={m.id ?? `ny-${i}`} className="space-y-2 rounded-lg border border-border bg-brand-cream/20 p-3">
                        <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                          <Input placeholder="Namn (t.ex. NKI)" value={m.namn} onChange={(e) => upd({ namn: e.target.value })} />
                          <Button
                            variant="ghost" size="icon" aria-label="Ta bort nyckeltal"
                            onClick={() => {
                              if (m.id) setBorttagnaMatt((p) => [...p, m.id ?? ""]);
                              setMatt(matt.filter((_, j) => j !== i));
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-brand-red" />
                          </Button>
                        </div>
                        <div className="grid gap-2 md:grid-cols-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Mätenhet</Label>
                            <Select
                              value={isCustom ? "__custom" : (m.enhet_text || "")}
                              onValueChange={(v) => upd({ enhet_text: v === "__custom" ? " " : v })}
                            >
                              <SelectTrigger><SelectValue placeholder="Välj enhet…" /></SelectTrigger>
                              <SelectContent>
                                {ENHET_VAL.map((e) => (
                                  <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                                ))}
                                <SelectItem value="__custom">Annat…</SelectItem>
                              </SelectContent>
                            </Select>
                            {isCustom && (
                              <Input className="mt-1" placeholder="Egen enhet" value={m.enhet_text.trim()}
                                onChange={(e) => upd({ enhet_text: e.target.value || " " })} />
                            )}
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Utgångsvärde (idag)</Label>
                            <TalInput value={m.utgangsvarde} onChange={(e) => upd({ utgangsvarde: e.target.value })} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Målvärde</Label>
                            <TalInput value={m.malvarde} onChange={(e) => upd({ malvarde: e.target.value })} />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Kommentar (frivillig)</Label>
                          <Textarea rows={2} maxLength={500} placeholder="En kort tanke eller notering som tydliggör nyckeltalet"
                            value={m.kommentar ?? ""} onChange={(e) => upd({ kommentar: e.target.value })} />
                        </div>
                      </div>
                    );
                  })}
                  <Button variant="outline" onClick={() => setMatt([...matt, { namn: "", enhet_text: "", malvarde: "", utgangsvarde: "" }])}>
                    <Plus className="mr-1.5 h-4 w-4" /> Lägg till nyckeltal
                  </Button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 5 · Aktiviteter</h2>
                  <p className="text-sm text-muted-foreground">Vilka aktiviteter ska genomföras för att nå målet?</p>
                </div>
                <AktivitetslistaFormular aktiviteter={aktiviteter} enhetId={enhetId}
                  onChange={(i, patch) => setAktiviteter((lista) => lista.map((a, j) => j === i ? { ...a, ...patch } : a))}
                  onRemove={(i) => {
                    const id = aktiviteter[i]?.id;
                    if (id) setBorttagnaAkt((lista) => [...lista, id]);
                    setAktiviteter((lista) => lista.filter((_, j) => j !== i));
                  }}
                  onAdd={() => setAktiviteter((lista) => [...lista, { titel: "", beskrivning: "", ansvarig: "", deadline: "", sparad: false }])} />
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-sans text-xl font-bold">Steg 6 · Granska & spara</h2>
                  <p className="text-sm text-muted-foreground">Kontrollera dina ändringar innan du sparar.</p>
                </div>
                <dl className="grid gap-3 rounded-lg border border-brand-red/20 bg-brand-cream/40 p-4 sm:grid-cols-2">
                  <div>
                    <dt className="font-hand text-sm text-muted-foreground">Målområde</dt>
                    <dd className="font-sans text-sm font-bold">{valtOmrade?.titel ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-hand text-sm text-muted-foreground">Affärsmål</dt>
                    <dd className="font-sans text-sm font-bold">{valtAffars?.titel ?? "—"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-hand text-sm text-muted-foreground">Verksamhetsmål</dt>
                    <dd className="font-sans text-sm font-bold">{titel || "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-hand text-sm text-muted-foreground">Nyckeltal</dt>
                    <dd className="font-sans text-sm font-bold">{matt.filter((m) => m.namn.trim()).length} st</dd>
                  </div>
                  <div>
                    <dt className="font-hand text-sm text-muted-foreground">Aktiviteter</dt>
                    <dd className="font-sans text-sm font-bold">{aktiviteter.filter((a) => a.titel.trim()).length} st</dd>
                  </div>
                </dl>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Föregående
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => spara(false)} disabled={!kanSpara}>
                  <Save className="mr-1.5 h-4 w-4" /> {busy ? "Sparar…" : "Spara ändringar"}
                </Button>
                {!sistaSteget ? (
                  <Button size="lg" onClick={() => setStep(step + 1)} disabled={!canNext()}>
                    Nästa: {STEPS[step + 1].label}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                ) : !redanInskickad && !redanGodkand ? (
                  <Button size="lg" onClick={() => spara(true)} disabled={!kanSpara}>
                    <Send className="mr-1.5 h-4 w-4" />
                    Skicka in för granskning
                  </Button>
                ) : <span className="text-xs text-muted-foreground">{redanGodkand ? "Godkännandet behålls när du sparar." : "Målet ligger kvar i granskningskön."}</span>}
              </div>
            </div>
          </CardContent>
        </Card>
        </div>
        <MalDialogSpalt malId={malId} />
        </div>
      </PageContent>
    </>
  );
}

async function kravSparande(result: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await result;
  if (error) throw new Error(error.message);
}
