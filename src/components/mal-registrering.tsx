import { TillbakaKnapp } from "@/components/tillbaka-knapp";
import { AktivitetslistaFormular } from "@/components/aktivitetslista-formular";
import { rikTextTillPlain } from "@/lib/rik-text";
import { normaliseraMatt, tolkaTal, TALHJALP, forslagsTal } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { DatumFalt } from "@/components/datum-falt";
import { DelomradeValjare } from "@/components/delomrade-valjare";
import { useDelomraden } from "@/lib/delomraden";
import { useAktivtAr } from "@/lib/verksamhetsar";
import { Stycken } from "@/components/stycken";
import { ArSelectItems } from "@/components/ar-select-items";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { useNavigate, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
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
  saveMalAnsvariga,
  PROCESS_KATEGORI_LABEL,
  type MalAnsvarigVal,
} from "@/lib/data";
import { MalAnsvarigaPicker } from "@/components/mal-ansvariga-picker";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";
import { aktivitetsansvar, aktivitetsforslagUtanAnsvar } from "@/lib/aktivitetsansvar";
import { MalkollPanel } from "@/components/malverkstan/malkoll-panel";
import { Malformuleringsforslag } from "@/components/malverkstan/malformuleringsforslag";
import { Maloverblick } from "@/components/maloverblick";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { foreslaAktiviteter, foreslaMatt } from "@/lib/ai-forslag.functions";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel,
} from "@/components/ui/select";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Save, Sparkles, Send, Check, Plus, Trash2, Target, Compass, ListChecks, Gauge, ChevronDown, X as XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BerorAvenOmraden } from "@/components/beror-aven-omraden";
import { HallbarhetValjare } from "@/components/hallbarhet-valjare";
import { HallbarhetsbidragForslag } from "@/components/hallbarhetsbidrag-forslag";
import { HallbarhetAndraTanke } from "@/components/hallbarhet-andra-tanke";
import { Textarea } from "@/components/ui/textarea";
import { HallbarhetKpiForslag } from "@/components/hallbarhet-kpi-forslag";
import { valTillKolumner, hallbarhetQuery, type HallbarhetVal } from "@/lib/hallbarhet";
import { FokusmalNotis, RadighetsNotis } from "@/components/hallbarhet/ansvar-ruta";

/** Hela målregistreringen – samma steg oavsett om den körs i Planera eller i Målverkstaden. */
export type MalUtkast = {
  malforslagId?: string;
  omradeId: string;
  apId: string;
  titel: string;
  beskrivning: string;
  ansvariga: MalAnsvarigVal[];
  processIds: string[];
  matt: MattDraft[];
  aktiviteter: AktivitetDraft[];
  hallbarhet?: HallbarhetVal;
  berorIds?: string[];
};

export type VerkstadLage = {
  sessionId?: string;
  enhetId: string;
  delomradeId?: string | null;
  enhetNamn: string;
  ar: number;
  initial?: Partial<MalUtkast>;
  onSpara: (utkast: MalUtkast) => Promise<void>;
  onAvbryt: () => void;
  /** Gruppens egna poster från Förflyttningen, att välja som aktiviteter. */
  forflyttning?: { id: string; titel: string; beskrivning: string | null }[];
  /** Titlar som redan använts som aktivitet på andra mål i verkstaden. */
  anvandaForflyttning?: string[];
};

type DelmalDraft = { period: string; varde: string };
export type MattDraft = {
  namn: string;
  enhet_text: string;
  malvarde: string;
  utgangsvarde: string;
  riktning: "upp" | "ner";
  frekvens: "manad" | "kvartal" | "tertial" | "halvar" | "ar";
  kalla: string;
  ansvarig: string;
  ansvarig_user_id: string | null;
  typ: "tal" | "bedomning";
  delmal: DelmalDraft[];
  hallbarhets_kpi_id?: string | null;
  kommentar?: string;
};

const nyttMatt = (p: Partial<MattDraft> = {}): MattDraft => ({
  namn: "",
  enhet_text: "",
  malvarde: "",
  utgangsvarde: "",
  riktning: "upp",
  frekvens: "ar",
  kalla: "",
  ansvarig: "",
  ansvarig_user_id: null,
  typ: "tal",
  delmal: [],
  ...p,
});

const FREKVENS_VAL: { value: MattDraft["frekvens"]; label: string; perioder: string[] }[] = [
  { value: "manad", label: "Varje månad", perioder: [] },
  { value: "kvartal", label: "Varje kvartal", perioder: ["Q1", "Q2", "Q3", "Q4"] },
  { value: "tertial", label: "Varje tertial (T1, T2, T3)", perioder: ["T1", "T2", "T3"] },
  { value: "halvar", label: "Varje halvår", perioder: ["Halvår 1", "Helår"] },
  { value: "ar", label: "En gång per år", perioder: [] },
];
export type AktivitetDraft = { titel: string; beskrivning: string; ansvarig: string; ansvarig_user_id?: string | null; medverkande_user_ids?: string[]; hela_teamet?: boolean; deadline: string; sparad?: boolean };

const ENHET_VAL: { value: string; label: string }[] = [
  { value: "%", label: "% (procent)" },
  { value: "st", label: "st (antal)" },
  { value: "kr", label: "kr" },
  { value: "tkr", label: "tkr" },
  { value: "NKI", label: "NKI" },
  { value: "NMI", label: "NMI" },
  { value: "dagar", label: "Dagar" },
  { value: "timmar", label: "Timmar" },
  { value: "kWh", label: "kWh" },
  { value: "kWh/m²", label: "kWh/m²" },
  { value: "m²", label: "m²" },
  { value: "ton", label: "Ton" },
  { value: "kg", label: "kg" },
];


const STEPS = [
  { key: "omrade", label: "Målområde", icon: Compass },
  { key: "affars", label: "Affärsmål", icon: Target },
  { key: "mal", label: "Verksamhetsmål", icon: Target },
  { key: "matt", label: "Nyckeltal", icon: Gauge },
  { key: "akt", label: "Aktiviteter", icon: ListChecks },
] as const;

export function MalRegistrering({
  search = {},
  verkstad,
}: {
  search?: { affars?: string; omrade?: string; delomrade?: string };
  verkstad?: VerkstadLage;
}) {
  const init = verkstad?.initial;
  const navigate = useNavigate();
  const { user } = useAuth();
  const perm = usePermissions();
  const { scope, scopedEnhetIds } = useScope();
  const aktivtAr = useAktivtAr();
  const [arVal, setAr] = useState<number | null>(verkstad?.ar ?? null);
  const ar = arVal ?? aktivtAr;

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const omraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const processer = useQuery({ queryKey: ["processer"], queryFn: fetchProcesser });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  

  // Förvald affärsmål/målområde från query (t.ex. från Styrkedjan)
  const forvaldAffars = search.affars
    ? affars.data?.find((a) => a.id === search.affars)
    : undefined;
  const initialOmrade =
    init?.omradeId ?? search.omrade ?? forvaldAffars?.malomrade_id ?? "";
  const initialApId = init?.apId ?? search.affars ?? "";
  const initialStep = init?.titel ? 2 : initialApId ? 2 : 0;

  // Steg-data
  const [step, setStep] = useState(initialStep);
  const [atergaTillSteg, setAtergaTillSteg] = useState<number | null>(null);
  const [omradeId, setOmradeId] = useState<string>(initialOmrade);
  const [apId, setApId] = useState<string>(initialApId);
  const [berorIds, setBerorIds] = useState<string[]>(init?.berorIds ?? []);
  const [titel, setTitel] = useState(init?.titel ?? "");
  const [beskrivning, setBeskrivning] = useState(init?.beskrivning ?? "");
  const [hb, setHb] = useState<HallbarhetVal>(init?.hallbarhet ?? []);
  const [ingenHb, setIngenHb] = useState(false);
  const hbOmraden = useQuery(hallbarhetQuery);
  const [hbSvar, setHbSvar] = useState<"ja" | "nej" | null>((init?.hallbarhet ?? []).length ? "ja" : null);
  const [hbNejOppen, setHbNejOppen] = useState(false);
  const [hbOmrade, setHbOmrade] = useState("");
  const [hbText, setHbText] = useState("");
  const [enhetId, setEnhetId] = useState(verkstad?.enhetId ?? "");
  const [delomradeId, setDelomradeId] = useState(verkstad?.delomradeId ?? search.delomrade ?? "");
  const delomraden = useDelomraden();
  const [ansvariga, setAnsvariga] = useState<MalAnsvarigVal[]>(init?.ansvariga ?? []);
  const [processIds, setProcessIds] = useState<Set<string>>(new Set(init?.processIds ?? []));
  const [matt, setMatt] = useState<MattDraft[]>(init?.matt ?? []);
  const [mattDetaljer, setMattDetaljer] = useState<number | null>(null);
  const [aktiviteter, setAktiviteter] = useState<AktivitetDraft[]>(init?.aktiviteter ?? []);
  const [busy, setBusy] = useState(false);
  const [sparat, setSparat] = useState<{ malId: string; skickat: boolean; titel: string } | null>(null);
  const nyttMal = () => {
    setSparat(null);
    setStep(0); setOmradeId(""); setApId(""); setTitel(""); setBeskrivning("");
    setHb([]); setIngenHb(false); setProcessIds(new Set()); setMatt([]); setAktiviteter([]);
    ansvarigaAndrade.current = false; setAnsvariga([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const [malkollOppen, setMalkollOppen] = useState(false);
  const [hurVetVi, setHurVetVi] = useState("");
  const mattForslagFn = useServerFn(foreslaMatt);
  const aktForslagFn = useServerFn(foreslaAktiviteter);
  const [aiMattBusy, setAiMattBusy] = useState(false);
  const [visaHbForslag, setVisaHbForslag] = useState(false);
  const [aiAktBusy, setAiAktBusy] = useState(false);
  const [aktForslag, setAktForslag] = useState<AktivitetDraft[]>([]);

  // När affärsmål laddats: säkerställ att målområdet är rätt om vi kom via ?affars=
  useEffect(() => {
    if (search.affars && !omradeId && affars.data) {
      const a = affars.data.find((x) => x.id === search.affars);
      if (a?.malomrade_id) setOmradeId(a.malomrade_id);
    }
  }, [affars.data, search.affars, omradeId]);

  // Förvälj enhetens chef som huvudansvarig när enheten väljs – tills man själv ändrar.
  const ansvarigaAndrade = useRef((init?.ansvariga?.length ?? 0) > 0);
  const andraAnsvariga = (v: MalAnsvarigVal[]) => {
    ansvarigaAndrade.current = true;
    setAnsvariga(v);
  };
  useEffect(() => {
    if (ansvarigaAndrade.current) return;
    if (!enhetId) { setAnsvariga([]); return; }
    const ansvarig = delomraden.data?.find((d) => d.id === delomradeId && d.enhet_id === enhetId)?.ansvarig_user_id;
    if (ansvarig) { setAnsvariga([{ user_id: ansvarig, huvudansvarig: true }]); return; }
    let avbruten = false;
    supabase
      .from("enhet_behorighet")
      .select("user_id")
      .eq("enhet_id", enhetId)
      .eq("roll", "enhetschef")
      .order("huvudansvarig", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (avbruten || ansvarigaAndrade.current) return;
        const chef = data?.[0]?.user_id;
        setAnsvariga(chef ? [{ user_id: chef, huvudansvarig: true }] : []);
      });
    return () => { avbruten = true; };
  }, [enhetId, delomradeId, delomraden.data]);

  /** Textfältet "agare" hålls i synk för listor och rapporter. */
  const huvudansvarigNamn = () => {
    const huvud = ansvariga.find((a) => a.huvudansvarig) ?? ansvariga[0];
    if (!huvud) return null;
    const p = profiler.data?.find((x) => x.id === huvud.user_id);
    return p?.namn || p?.epost || null;
  };


  const valjbara = sorteraHierarkiskt(
    (orgs.data ?? []).filter((o) => perm.kanSkapaMalPaEnhet(o.id)),
  );

  // Förvälj enheten man står på (eller sin egen enhet) så att målet inte
  // hamnar på fel nivå av ren glömska.
  const scopeNyckel = scope.mode === "enhet" ? scope.enhetId : "org";
  const senasteScope = useRef<string | null>(null);
  useEffect(() => {
    if (verkstad || valjbara.length === 0) return;
    // Kör vid start och varje gång man byter enhet i organisationsväljaren.
    if (enhetId && senasteScope.current === scopeNyckel) return;
    senasteScope.current = scopeNyckel;

    // 1) Exakt den valda enheten om man får redigera där.
    // 2) Annars en enhet inom vald del av organisationen (helst sin egen).
    // 3) Annars sin egen enhet.
    const exakt = valjbara.find((o) => scope.mode === "enhet" && o.id === scope.enhetId);
    const inomScope =
      scope.mode === "enhet"
        ? (valjbara.find((o) => scopedEnhetIds.has(o.id) && perm.egnaEnhetIds.includes(o.id)) ??
           valjbara.find((o) => scopedEnhetIds.has(o.id)))
        : undefined;
    const egen = valjbara.find((o) => perm.egnaEnhetIds.includes(o.id));
    const val =
      exakt?.id ?? inomScope?.id ?? egen?.id ?? (valjbara.length === 1 ? valjbara[0].id : "");
    if (val) setEnhetId(val);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeNyckel, valjbara.length]);

  const affarsForOmrade = useMemo(
    () => (affars.data ?? []).filter((a) => a.malomrade_id === omradeId),
    [affars.data, omradeId],
  );

  const valtOmrade = omraden.data?.find((o) => o.id === omradeId);
  const valtAffars = affars.data?.find((a) => a.id === apId);

  const aiInput = () => ({
    titel: titel.trim(),
    beskrivning: beskrivning.trim(),
    affarsplansmal: valtAffars?.titel ?? "",
    enhetId: enhetId || undefined,
  });

  const hamtaMattForslag = async () => {
    if (!titel.trim()) { toast.error("Skriv målets titel först"); return; }
    setAiMattBusy(true);
    try {
      const res = await mattForslagFn({ data: aiInput() });
      setMatt((prev) => [
        ...prev.filter((m) => m.namn.trim()),
        ...res.matt.map((m) => nyttMatt({ namn: m.namn, enhet_text: m.enhet, malvarde: forslagsTal(m.malvarde) })),
      ]);
      toast.success(`Rodret föreslog ${res.matt.length} nyckeltal`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte hämta förslag");
    } finally {
      setAiMattBusy(false);
    }
  };

  const hamtaAktForslag = async () => {
    if (!titel.trim()) { toast.error("Skriv målets titel först"); return; }
    setAiAktBusy(true);
    try {
      const res = await aktForslagFn({ data: aiInput() });
      if (res.aktiviteter.length === 0) {
        setAktForslag([]);
        toast.info(res.for_lite || "Beskriv målet lite mer, så kan Rodret ge bättre förslag.", { duration: 8000 });
        return;
      }
      setAktForslag(res.aktiviteter.map(aktivitetsforslagUtanAnsvar));
      toast.success(`Rodret har ${res.aktiviteter.length} förslag. Välj de du vill använda.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte hämta förslag");
    } finally {
      setAiAktBusy(false);
    }
  };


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

  const save = async (skickaIn: boolean) => {
    if (hbNejOppen) { toast.info("Ta ställning till hållbarhetsperspektivet", { description: "Välj Behåll Nej eller Ändra till Ja innan du sparar." }); return; }
    if (!user) return;
    if (!titel.trim() || !enhetId) return toast.error("Titel och enhet krävs");
    if (!perm.kanRedigeraMalI(enhetId, delomradeId)) return toast.error("Du behöver välja ett delområde du ansvarar för.");
    let sparMatt: MattDraft[];
    try { sparMatt = normaliseraMatt(matt.filter((m) => m.namn.trim())); } catch { toast.info("Kontrollera nyckeltalens värden", { description: TALHJALP, duration: 10000 }); setStep(3); return; }
    if (!verkstad && skickaIn) {
      if (!hbSvar) { toast.info("Svara på hållbarhetsfrågan", { description: "Svara Ja eller Nej på om målet har ett hållbarhetsperspektiv innan du skickar in." }); return; }
      if (hbSvar === "ja" && !hb.length && !hbOmrade) { toast.info("Välj ett hållbarhetsområde", { description: "Välj vilket område målet bidrar till innan du skickar in." }); return; }
    }
    const egetHb = !verkstad && hbSvar === "ja" && !hb.length && hbOmrade;
    setBusy(true);
    if (verkstad) {
      try {
        await verkstad.onSpara({
          malforslagId: init?.malforslagId,
          omradeId, apId, titel: titel.trim(), beskrivning, ansvariga,
          processIds: Array.from(processIds), matt: sparMatt, aktiviteter,
          hallbarhet: hb,
          berorIds: berorIds.filter((x) => x !== omradeId),
        });
      } catch (e) {
        toast.error("Kunde inte spara målet", { description: e instanceof Error ? e.message : undefined });
      } finally {
        setBusy(false);
      }
      return;
    }
    const { data, error } = await supabase.from("verksamhetsmal").insert({
      titel: titel.trim(),
      beskrivning: beskrivning || null,
      enhet_id: enhetId,
      delomrade_id: delomradeId || null,
      affarsplansmal_id: apId || null,
      beror_malomrade_ids: berorIds.filter((x) => x !== omradeId),
      har_hallbarhet: hbSvar === "nej" ? false : hb.length > 0 || !!egetHb,
      hallbarhet_besvarad: hbSvar !== null,
      hallbarhetsomrade_id: hbSvar === "nej" ? null : egetHb ? hbOmrade : valTillKolumner(hb).id1,
      hallbarhet_bidrag: hbSvar === "nej" ? null : egetHb ? hbText.trim() || null : valTillKolumner(hb).b1,
      hallbarhetsomrade2_id: valTillKolumner(hb).id2,
      hallbarhet_bidrag2: valTillKolumner(hb).b2,
      agare: huvudansvarigNamn(),
      ar,
      skapad_av: user.id,
      status: skickaIn ? "inskickad" : "utkast",
      inskickad_at: skickaIn ? new Date().toISOString() : null,
    }).select().single();
    if (error || !data) {
      setBusy(false);
      return toast.error("Kunde inte spara målet", { description: error?.message });
    }
    const malId = data.id;
    if (processIds.size > 0) {
      await supabase.from("mal_process").insert(
        Array.from(processIds).map((pid) => ({ mal_id: malId, process_id: pid })),
      );
    }
    const mattRader = sparMatt
      .filter((m) => m.namn.trim())
      .map((m, i) => ({
        mal_id: malId,
        namn: m.namn.trim(),
        enhet_text: m.enhet_text || null,
        malvarde: m.typ === "tal" ? tolkaTal(m.malvarde) : null,
        utgangsvarde: m.typ === "tal" ? tolkaTal(m.utgangsvarde) : null,
        riktning: m.riktning,
        frekvens: m.frekvens,
        kalla: m.kalla.trim() || null,
        ansvarig: m.ansvarig.trim() || null,
        ansvarig_user_id: m.ansvarig_user_id,
        typ: m.typ,
        delmal: m.typ === "tal" ? m.delmal.filter((d) => d.varde) : [],
        sortering: i,
        hallbarhets_kpi_id: m.hallbarhets_kpi_id ?? null,
        kommentar: m.kommentar?.trim() || null,
      }));
    if (mattRader.length) await supabase.from("matt").insert(mattRader);
    const aktRader = aktiviteter
      .filter((a) => a.titel.trim())
      .map((a) => ({
        mal_id: malId,
        titel: a.titel.trim(),
        beskrivning: a.beskrivning || null,
        ...aktivitetsansvar(a),
        medverkande_user_ids: medverkandeIds(a.medverkande_user_ids, a.ansvarig_user_id),
        hela_teamet: a.hela_teamet ?? false,
        deadline: a.deadline || null,
        status: "ej_pabörjad" as const,
      }));
    if (aktRader.length) await supabase.from("aktivitet").insert(aktRader);
    if (ansvariga.length) {
      try {
        await saveMalAnsvariga(malId, ansvariga);
      } catch {
        toast.error("Målet sparades, men ansvariga kunde inte kopplas");
      }
    }
    if (skickaIn) {
      await supabase.from("mal_kommentar").insert({
        mal_id: malId,
        forfattare_id: user.id,
        forfattare_namn: (user.user_metadata as { namn?: string })?.namn ?? user.email ?? null,
        typ: "inskickad",
        meddelande: "Målet har skickats in för granskning.",
      });
    }
    setBusy(false);
    setSparat({ malId, skickat: skickaIn, titel: titel.trim() });
  };

  if (!verkstad && !perm.loading && valjbara.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Planera din verksamhet"
          title="Skapa nytt verksamhetsmål"
          description="Du har läsbehörighet i verktyget."
          actions={
            <TillbakaKnapp />
          }
        />
        <PageContent>
          <div className="rounded-2xl border-2 border-dashed border-border bg-muted/30 p-8 text-center">
            <p className="font-sans text-lg font-bold">Du kan inte registrera mål</p>
            <p className="mx-auto mt-2 max-w-md font-serif text-muted-foreground">
              Verksamhetsmålen ägs av enhetschefen. Be din chef ge dig behörighet att
              registrera och redigera mål om du ska kunna göra det här.
            </p>
          </div>
        </PageContent>
      </>
    );
  }

  const Wrap = verkstad ? "div" : PageContent;
  return (
    <>
      {!verkstad && <PageHeader
        eyebrow="Planera din verksamhet"
        title="Skapa nytt verksamhetsmål"
        description="Följ stegen — välj målområde, koppla affärsmål, beskriv målet, lägg till nyckeltal och aktiviteter."
        actions={
          <TillbakaKnapp />
        }
      />}
      <Wrap>
        {/* Stegindikator */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const done = i < step;
            const active = i === step;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => { if (i <= step) setStep(i); }}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  active && "border-brand-red bg-brand-red text-white",
                  done && !active && "border-brand-red/40 bg-brand-red/10 text-brand-red",
                  !active && !done && "border-border bg-white text-muted-foreground",
                )}
              >
                <span className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                  active && "bg-white text-brand-red",
                  done && !active && "bg-brand-red text-white",
                  !active && !done && "bg-muted",
                )}>
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <Icon className="h-4 w-4" />
                <span className="font-sans font-semibold">{s.label}</span>
              </button>
            );
          })}
        </div>

        {step >= 2 && <Maloverblick
          titel={titel}
          beskrivning={beskrivning}
          malomrade={valtOmrade?.titel}
          affarsmal={valtAffars?.titel}
          onAndra={step > 2 ? () => { setAtergaTillSteg(step); setStep(2); } : undefined}
        />}

        <Card className="border-border/70">
          <CardContent className="space-y-5 p-6">
            {/* STEG 1: Målområde */}
            {step === 0 && (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <FokusmalNotis />
                  <RadighetsNotis enhetId={verkstad?.enhetId ?? (enhetId || (scope.mode === "enhet" ? scope.enhetId : null))} />
                </div>
                <StegRubrik nr={1} rubrik="Vilket målområde tillhör målet?">
                  Välj det målområde från affärsplanen som ditt mål bidrar till. Läs beskrivningen —
                    ju bättre ditt mål passar området, desto pricksäkrare blir det.
                </StegRubrik>
                <div className="grid gap-3 md:grid-cols-3">
                  {(omraden.data ?? []).map((o) => {
                    const on = o.id === omradeId;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => { setOmradeId(o.id); setApId(""); }}
                        className={cn(
                          "flex h-full flex-col rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:hover:translate-y-0",
                          on ? "border-brand-red bg-brand-red/5 ring-2 ring-brand-red/30" : "border-border bg-white hover:border-brand-red/40",
                        )}
                      >
                        <div className="mb-2 flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: o.farg ?? "#c8102e" }} />
                          <span className="font-sans text-base font-bold">{o.titel}</span>
                        </div>
                        {o.beskrivning && (
                          <Stycken className="font-serif text-sm leading-relaxed text-muted-foreground" text={o.beskrivning} />
                        )}
                      </button>
                    );
                  })}
                </div>
                <BerorAvenOmraden omraden={omraden.data ?? []} huvudId={omradeId} valda={berorIds} onChange={setBerorIds} />
              </div>
            )}

            {/* STEG 2: Affärsmål */}
            {step === 1 && (
              <div className="space-y-4">
                <StegRubrik nr={2} rubrik="Vilket affärsmål stödjer ditt mål?">
                  Välj det affärsmål som ditt verksamhetsmål ska bidra till att uppfylla.
                </StegRubrik>

                {/* Kontextpanel — valt målområde med full beskrivning från affärsplanen */}
                {valtOmrade && (
                  <div
                    className="rounded-lg border-l-4 bg-muted/40 p-4"
                    style={{ borderLeftColor: valtOmrade.farg ?? "#c8102e" }}
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span className="font-hand text-sm text-muted-foreground">Målområde från affärsplanen</span>
                    </div>
                    <div className="font-sans text-base font-bold">{valtOmrade.titel}</div>
                    {valtOmrade.beskrivning && (
                      <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={valtOmrade.beskrivning} />
                    )}
                  </div>
                )}

                <div className="grid gap-2">
                  {affarsForOmrade.length === 0 && (
                    <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                      Inga affärsmål registrerade för detta målområde ännu.
                    </p>
                  )}
                  {affarsForOmrade.map((a, idx) => {
                    const on = a.id === apId;
                    const nr = a.titel.match(/^\s*(\d+)[.)]\s*/);
                    const siffra = nr ? nr[1] : String(idx + 1);
                    const titelUtanNr = nr ? a.titel.slice(nr[0].length) : a.titel;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setApId(a.id)}
                        className={cn(
                          "flex items-center gap-4 rounded-lg border p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
                          on ? "border-brand-red bg-brand-red/5 ring-1 ring-brand-red" : "border-border/70 bg-white hover:border-brand-red/40",
                        )}
                      >
                        <span
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-sans text-lg font-bold text-white"
                          style={{ backgroundColor: valtOmrade?.farg ?? "#b91c1c" }}
                        >
                          {on ? <Check className="h-6 w-6" /> : siffra}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-sans text-base font-bold">{titelUtanNr}</div>
                          {(a.affarsplan_text ?? a.beskrivning) && (
                            <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={a.affarsplan_text ?? a.beskrivning} />
                          )}
                          {a.indikatorer && (
                            <p className="mt-2 font-sans text-xs text-muted-foreground">
                              <span className="font-semibold">Indikatorer:</span> {a.indikatorer}
                            </p>
                          )}

                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}


            {/* STEG 3: Verksamhetsmål */}
            {step === 2 && (
              <div className="space-y-5">
                <StegRubrik nr={3} rubrik="Beskriv ditt verksamhetsmål">
                  Formulera målet så det tydligt bidrar till affärsmålet nedan.
                </StegRubrik>
                {verkstad?.sessionId && perm.kanRedigeraMalI(enhetId, delomradeId) && <Malformuleringsforslag
                  key={`${verkstad.sessionId}:${apId}`} sessionId={verkstad.sessionId} affarsmalId={apId || undefined} titel={titel} beskrivning={beskrivning}
                  onValj={(f) => { setTitel(f.titel); setBeskrivning(f.beskrivning); }}
                />}

                {/* Kontextpanel — vald röd tråd från affärsplanen */}
                {(valtOmrade || valtAffars) && (
                  <div
                    className="rounded-lg border border-border border-l-4 bg-muted/50 p-4 shadow-sm"
                    style={{ borderLeftColor: valtOmrade?.farg ?? "#c8102e" }}
                  >
                    {valtOmrade && (
                      <div className="mb-2">
                        <div className="font-hand text-sm text-muted-foreground">Målområde</div>
                        <div className="font-sans text-sm font-bold">{valtOmrade.titel}</div>
                      </div>
                    )}
                    {valtAffars && (
                      <div>
                        <div className="font-hand text-sm text-muted-foreground">Affärsmål</div>
                        <div className="font-sans text-sm font-bold">{valtAffars.titel}</div>
                        {(valtAffars.affarsplan_text ?? valtAffars.beskrivning) && (
                          <Stycken className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground" text={valtAffars.affarsplan_text ?? valtAffars.beskrivning} />
                        )}
                        {valtAffars.indikatorer && (
                          <p className="mt-2 font-sans text-xs text-muted-foreground">
                            <span className="font-semibold">Indikatorer:</span> {valtAffars.indikatorer}
                          </p>
                        )}
                      </div>
                    )}

                  </div>
                )}

                <div className="rounded-lg border border-border/60 bg-muted/25 p-4">
                  <Label>Titel på målet *</Label>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    En kort, mätbar rubrik – vad ska uppnås och till när?
                  </p>
                  <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/25 p-4">
                  <Label>Beskriv målet</Label>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    Vad ska uppnås, varför är det viktigt och hur mäts det?
                  </p>
                  <RichText rows={10} value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
                </div>
                <div className="grid gap-x-4 gap-y-3 rounded-lg border border-border/60 bg-muted/25 p-3 md:grid-cols-[1fr_1fr_auto]">
                  {verkstad ? (
                    <div className="min-w-0">
                      <Label className="text-sm">Enhet och år</Label>
                      <p className="mt-2 font-sans text-sm font-semibold">{verkstad.enhetNamn} · {verkstad.ar}</p>
                    </div>
                  ) : (
                  <div className="min-w-0">
                    <Label className="text-sm">Vilken enhet gäller målet? *</Label>
                    <p className="mb-1 text-xs leading-snug text-muted-foreground">
                      Enheten som ansvarar för att målet nås.
                    </p>
                    <EnhetTreeSelect enheter={valjbara} value={enhetId} onChange={setEnhetId} />
                  </div>
                  )}
                  {!verkstad && <DelomradeValjare enhetId={enhetId} value={delomradeId} onChange={setDelomradeId} />}
                  {verkstad?.delomradeId && <p className="font-semibold text-brand-teal">{delomraden.data?.find((d) => d.id === verkstad.delomradeId)?.namn}</p>}
                  <div className="min-w-0">
                    <Label className="text-sm">Vem eller vilka är ansvariga för målet?</Label>
                    <p className="mb-1 text-xs leading-snug text-muted-foreground">
                      Välj en eller flera. Den med krona är huvudansvarig.
                    </p>
                    <MalAnsvarigaPicker value={ansvariga} onChange={andraAnsvariga} enhetId={enhetId || null} />
                  </div>
                  {!verkstad && <div className="md:w-40">
                    <Label className="text-sm">Vilket år gäller målet?</Label>
                    <p className="mb-1 text-xs leading-snug text-muted-foreground">
                      Året målet följs upp under.
                    </p>
                    <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <ArSelectItems oppnaAr />
                      </SelectContent>
                    </Select>
                  </div>}
                </div>
              </div>
            )}

            {/* STEG 4: Nyckeltal */}
            {step === 3 && (
              <div className="space-y-4">
                <StegRubrik nr={4} rubrik="Hur vet ni att målet nås?">
                  Skriv vad ni mäter och vad ni vill nå. Inget mer behövs nu — resten går att fylla i senare.
                </StegRubrik>

                {/* Färdiga indikatorer från affärsmålet */}
                {(valtAffars?.indikatorer ?? "").trim() && (
                  <div className="rounded-lg border border-border/60 bg-muted/25 p-4">
                    <p className="font-sans text-sm font-semibold">Förslag från affärsmålet</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(valtAffars?.indikatorer ?? "")
                        .split(/[,;\n]/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((ind) => {
                          const redan = matt.some((m) => m.namn.trim().toLowerCase() === ind.toLowerCase());
                          return (
                            <Button
                              key={ind}
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={redan}
                              className="bg-card"
                              onClick={() => setMatt([...matt, nyttMatt({ namn: ind })])}
                            >
                              <Plus className="mr-1.5 h-3.5 w-3.5" /> {ind}
                            </Button>
                          );
                        })}
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-border bg-muted/25 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Sparkles className="h-4 w-4 text-brand-red" />
                    <span className="font-sans text-sm font-semibold">Behöver ni idéer?</span>
                    <Button size="sm" variant="outline" className="border-brand-red/30 text-brand-red hover:bg-brand-red/5" onClick={() => { setVisaHbForslag(true); hamtaMattForslag(); }} disabled={aiMattBusy}>
                      {aiMattBusy ? "Rodret tänker…" : "Låt Rodret föreslå nyckeltal"}
                    </Button>
                  </div>
                  {visaHbForslag && (
                    <div className="mt-3">
                      <HallbarhetKpiForslag
                        omradeIds={hb.map((x) => x.id)}
                        enhetNiva={(orgs.data ?? []).find((o) => o.id === enhetId)?.niva ?? null}
                        befintliga={matt.map((m) => m.namn)}
                        onLaggTill={(namn, utg, kpiId) => setMatt((prev) => [...prev, nyttMatt({ namn, hallbarhets_kpi_id: kpiId, ...(utg ? { utgangsvarde: utg } : {}) })])}
                      />
                    </div>
                  )}
                </div>

                {verkstad?.forflyttning && verkstad.forflyttning.length > 0 && (() => {
                  const anvanda = new Set([
                    ...(verkstad.anvandaForflyttning ?? []),
                    ...aktiviteter.map((a) => a.titel.trim()),
                  ].map((t) => t.toLowerCase()));
                  return (
                    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                      <div>
                        <div className="font-sans text-sm font-bold">Från er förflyttning</div>
                        <p className="text-xs text-muted-foreground">Klicka på en post för att ta med den som aktivitet. Det ni redan tagit med är nedtonat. En post kan bara läggas till en gång per mål.</p>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {verkstad.forflyttning.map((p) => {
                          const anvand = anvanda.has(p.titel.trim().toLowerCase());
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setAktiviteter((a) => a.some((x) => x.titel.trim().toLowerCase() === p.titel.trim().toLowerCase()) ? a : [...a, { titel: p.titel, beskrivning: p.beskrivning ?? "", ansvarig: "", deadline: "", sparad: false }])}
                              className={cn(
                                "flex items-start gap-2 rounded-md border border-border bg-card p-2.5 text-left font-serif text-sm transition-colors hover:border-brand-red/40",
                                anvand && "opacity-50",
                              )}
                            >
                              {anvand ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-status-green" /> : <Plus className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />}
                              <span>{p.titel}{anvand && <span className="ml-2 font-sans text-xs text-muted-foreground">Taget med</span>}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-5">
                  {matt.map((m, i) => {
                    const upd = (p: Partial<MattDraft>) =>
                      setMatt(matt.map((x, j) => (j === i ? { ...x, ...p } : x)));
                    const frek = FREKVENS_VAL.find((f) => f.value === m.frekvens)!;
                    const enhetText = m.enhet_text.trim() ? ` ${m.enhet_text.trim()}` : "";
                    const isCustom = m.enhet_text !== "" && !ENHET_VAL.some((e) => e.value === m.enhet_text);
                    const oppet = mattDetaljer === i;
                    return (
                      <div key={i} className="overflow-hidden rounded-lg border border-border border-l-4 border-l-primary bg-card shadow-sm">
                        <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-4 py-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                          <span className="min-w-0 truncate text-sm font-semibold">
                            Nyckeltal {i + 1}{m.namn.trim() ? ` · ${m.namn.trim()}` : ""}
                          </span>
                        </div>
                        <div className="space-y-3 p-4">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 space-y-1">
                            <Label className="text-sm font-semibold">Vad mäter ni?</Label>
                            <Input placeholder="t.ex. NKI, Sjukfrånvaro, Energianvändning" value={m.namn}
                              onChange={(e) => upd({ namn: e.target.value })} />
                          </div>
                          <Button variant="ghost" size="icon" className="mt-6" onClick={() => setMatt(matt.filter((_, j) => j !== i))}
                            aria-label="Ta bort nyckeltal">
                            <Trash2 className="h-4 w-4 text-brand-red" />
                          </Button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {m.typ === "tal" ? (
                            <>
                              <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Värde idag</Label>
                                <TalInput className="bg-card" placeholder="t.ex. 78" value={m.utgangsvarde}
                                  onChange={(e) => upd({ utgangsvarde: e.target.value })} />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Målvärde</Label>
                                <TalInput className="bg-card" placeholder="t.ex. 82" value={m.malvarde}
                                  onChange={(e) => upd({ malvarde: e.target.value })} />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Enhet</Label>
                                {isCustom ? (
                                  <div className="relative">
                                    <Input autoFocus className="bg-card pr-9" placeholder="Skriv enhet, t.ex. ärenden/vecka"
                                      value={m.enhet_text.trim()} onChange={(e) => upd({ enhet_text: e.target.value || " " })} />
                                    <button type="button" title="Välj från listan"
                                      onClick={() => upd({ enhet_text: "" })}
                                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
                                      <XIcon className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <Select
                                    value={m.enhet_text || ""}
                                    onValueChange={(v) => upd({ enhet_text: v === "__custom" ? " " : v })}
                                  >
                                    <SelectTrigger className="bg-card"><SelectValue placeholder="Välj enhet…" /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="__custom">Annat (skriv själv)…</SelectItem>
                                      {ENHET_VAL.map((e) => (
                                        <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </div>
                            </>
                          ) : (
                            <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
                              Följs upp med en bedömning i stället för en siffra.
                            </p>
                          )}
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Följs upp</Label>
                            <Select
                              value={m.frekvens}
                              onValueChange={(v) => upd({ frekvens: v as MattDraft["frekvens"], delmal: [] })}
                            >
                              <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {FREKVENS_VAL.map((f) => (
                                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Kommentar (frivillig)</Label>
                          <Textarea rows={2} maxLength={500} className="bg-card" placeholder="En kort tanke eller notering som tydliggör nyckeltalet"
                            value={m.kommentar ?? ""} onChange={(e) => upd({ kommentar: e.target.value })} />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                            onClick={() => upd({ typ: m.typ === "tal" ? "bedomning" : "tal" })}
                          >
                            {m.typ === "tal" ? "Vi har ingen siffra — följ upp med bedömning" : "Vi har en siffra ändå"}
                          </button>
                          <button
                            type="button"
                            className="ml-auto text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                            onClick={() => setMattDetaljer(oppet ? null : i)}
                          >
                            {oppet ? "Dölj detaljer" : "Fler detaljer (frivilligt)"}
                          </button>
                        </div>

                        {oppet && (
                          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/25 p-3">
                            <div className="grid gap-3 md:grid-cols-2">
                              {m.typ === "tal" && (
                                <div className="space-y-1">
                                  <Label className="text-xs text-muted-foreground">Vilket håll är bra?</Label>
                                  <Select value={m.riktning} onValueChange={(v) => upd({ riktning: v as MattDraft["riktning"] })}>
                                    <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="upp">Högre är bättre</SelectItem>
                                      <SelectItem value="ner">Lägre är bättre</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                              <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Var hämtas siffran?</Label>
                                <Input className="bg-card" placeholder="t.ex. NKI-enkäten, ekonomisystemet"
                                  value={m.kalla} onChange={(e) => upd({ kalla: e.target.value })} />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Vem rapporterar in?</Label>
                                <Input className="bg-card" placeholder="Namn eller roll"
                                  value={m.ansvarig} onChange={(e) => upd({ ansvarig: e.target.value })} />
                              </div>
                            </div>

                            {m.typ === "tal" && frek.perioder.length > 0 && (
                              <div className="space-y-2 border-t border-border/60 pt-3">
                                <p className="text-xs text-muted-foreground">Delmål under året (frivilligt).</p>
                                <div className="grid gap-3 md:grid-cols-4">
                                  {frek.perioder.map((p) => {
                                    const rad = m.delmal.find((d) => d.period === p);
                                    return (
                                      <div key={p} className="space-y-1">
                                        <Label className="text-xs text-muted-foreground">{p}</Label>
                                        <TalInput
                                          className="bg-card"
                                          placeholder="—"
                                          value={rad?.varde ?? ""}
                                          onChange={(e) =>
                                            upd({
                                              delmal: [
                                                ...m.delmal.filter((d) => d.period !== p),
                                                ...(e.target.value ? [{ period: p, varde: e.target.value }] : []),
                                              ],
                                            })
                                          }
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {m.namn.trim() && (
                          <p className="rounded-md bg-primary/5 px-3 py-2 text-sm text-foreground">
                            {m.typ === "tal" && m.malvarde ? (
                              <>
                                {m.namn.trim()} ska {m.riktning === "upp" ? "öka till" : "minska till"} {m.malvarde}
                                {enhetText}
                                {m.utgangsvarde ? ` (från ${m.utgangsvarde}${enhetText})` : ""}.
                              </>
                            ) : (
                              <>{m.namn.trim()} följs upp med en bedömning.</>
                            )}
                          </p>
                        )}
                      </div>
                        </div>
                    );
                  })}
                  <Button
                    variant={matt.length === 0 ? "default" : "outline"}
                    size={matt.length === 0 ? "lg" : "default"}
                    className={matt.length === 0 ? "w-full sm:w-auto" : undefined}
                    onClick={() => setMatt([...matt, nyttMatt()])}
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> {matt.length === 0 ? "Lägg till nyckeltal" : "Lägg till ett nyckeltal till"}
                  </Button>
                </div>
              </div>
            )}


            {/* STEG 5: Aktiviteter */}
            {step === 4 && (
              <div className="space-y-4">

                <Dialog open={malkollOppen} onOpenChange={setMalkollOppen}>
                  <DialogContent className="flex h-[90dvh] max-w-[min(95vw,1400px)] flex-col overflow-hidden p-4 sm:p-6">
                    <DialogHeader>
                      <DialogTitle>Feedback från Rodret</DialogTitle>
                    </DialogHeader>
                    <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                    <MalkollPanel
                      titel={titel}
                      beskrivning={beskrivning}
                      hurVetVi={hurVetVi}
                      onTitel={setTitel}
                      onBeskrivning={setBeskrivning}
                      onHurVetVi={setHurVetVi}
                      enhetNamn={verkstad?.enhetNamn ?? valjbara.find((e) => e.id === enhetId)?.namn ?? ""}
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
                      allaAffarsmal={(affars.data ?? []).map((a) => ({
                        id: a.id,
                        titel: a.titel,
                        malomrade_titel: omraden.data?.find((o) => o.id === a.malomrade_id)?.titel ?? "",
                      }))}
                      nyckeltal={matt.map((m) => ({
                        namn: m.namn,
                        enhet: m.enhet_text,
                        utgangsvarde: m.utgangsvarde,
                        malvarde: m.malvarde,
                      }))}
                      aktiviteter={aktiviteter.map((a) => ({ titel: a.titel, beskrivning: a.beskrivning }))}
                      allaMalomraden={omraden.data ?? []}
                      berorAven={berorIds}
                      onToggleBeror={(id) => setBerorIds((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]))}
                      onBytAffarsmal={(id) => {
                        const nytt = affars.data?.find((a) => a.id === id);
                        setApId(id);
                        if (nytt?.malomrade_id) setOmradeId(nytt.malomrade_id);
                        toast.success("Målet är kopplat till det nya affärsmålet");
                      }}
                      onLaggTillIndikator={(ind) => {
                        setMatt((m) => [
                          ...m,
                          nyttMatt({
                            namn: ind.namn,
                            enhet_text: ind.enhet,
                            utgangsvarde: forslagsTal(ind.utgangsvarde),
                            malvarde: forslagsTal(ind.malvarde),
                          }),
                        ]);
                        toast.success("Nyckeltalet är tillagt");
                      }}
                      onLaggTillAktivitet={(t) => {
                        setAktiviteter((a) => [...a, { titel: t, beskrivning: "", ansvarig: "", deadline: "" }]);
                        toast.success("Aktiviteten är tillagd");
                      }}
                      onTaBortNyckeltal={(i) => setMatt((m) => m.filter((_, j) => j !== i))}
                      onTaBortAktivitet={(i) => setAktiviteter((a) => a.filter((_, j) => j !== i))}
                    />
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border pt-3">
                      <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => setMalkollOppen(false)}>Fortsätt i formuläret</Button>
                      <Button
                        className="h-auto min-h-11 whitespace-normal"
                        onClick={() => {
                          setMalkollOppen(false);
                          save(true);
                        }}
                        disabled={busy || hbNejOppen || !titel.trim() || !enhetId}
                      >
                        <Save className="mr-1.5 h-4 w-4" />
                        {busy ? "Sparar…" : verkstad ? "Spara ändringarna i verkstaden" : "Skicka in för granskning"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>

                <StegRubrik nr={5} rubrik="Lägg till aktiviteter">
                  Vilka konkreta aktiviteter ska genomföras för att nå målet? Har du inte aktiviteterna klara ännu? Hoppa över — du kan lägga till dem senare på målets sida.
                </StegRubrik>
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand-red/20 bg-brand-cream/40 p-3">
                  <Sparkles className="h-4 w-4 text-brand-red" />
                  <span className="font-serif text-sm">Låt Rodret föreslå aktiviteter utifrån målets namn, beskrivning och affärsmål.</span>
                  <Button size="sm" variant="outline" className="ml-auto" onClick={hamtaAktForslag} disabled={aiAktBusy}>
                    {aiAktBusy ? "Rodret tänker…" : "Fråga Rodret"}
                  </Button>
                </div>
                {aktForslag.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-dashed border-brand-red/40 bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-sans text-sm font-bold">Rodrets förslag</div>
                        <p className="text-xs text-muted-foreground">Inget är valt än. Ta med de förslag som passar, sedan kan du ändra text, ansvarig och datum.</p>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => setAktForslag([])}>Stäng förslagen</Button>
                    </div>
                    {aktForslag.map((f, i) => (
                      <div key={i} className="flex items-start gap-3 rounded-md border border-border bg-brand-cream/20 p-3">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
                        <div className="min-w-0 flex-1">
                          <div className="font-sans text-sm font-semibold">{f.titel}</div>
                          {f.beskrivning && <p className="mt-0.5 font-serif text-sm text-muted-foreground">{rikTextTillPlain(f.beskrivning)}</p>}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          <Button size="sm" disabled={aktiviteter.some((x) => x.sparad === false)}
                            onClick={() => {
                              setAktiviteter([...aktiviteter, { ...f, sparad: false }]);
                              setAktForslag(aktForslag.filter((_, j) => j !== i));
                            }}>
                            <Plus className="mr-1 h-3.5 w-3.5" /> Ta med
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setAktForslag(aktForslag.filter((_, j) => j !== i))}>
                            Inte aktuell
                          </Button>
                        </div>
                      </div>
                    ))}
                    {aktiviteter.some((x) => x.sparad === false) && (
                      <p className="text-xs text-muted-foreground">Avsluta aktiviteten med ”Klar med aktivitet” innan du tar med nästa förslag.</p>
                    )}
                  </div>
                )}
                <AktivitetslistaFormular aktiviteter={aktiviteter} enhetId={enhetId}
                  onChange={(i, patch) => setAktiviteter((lista) => lista.map((a, j) => j === i ? { ...a, ...patch } : a))}
                  onRemove={(i) => setAktiviteter((lista) => lista.filter((_, j) => j !== i))}
                  onAdd={() => setAktiviteter((lista) => [...lista, { titel: "", beskrivning: "", ansvarig: "", deadline: "", sparad: false }])} />

                <div className="rounded-lg border border-brand-red/20 bg-brand-cream/40 p-4">
                  <div className="mb-2 font-sans font-bold">Sammanfattning</div>
                  <ul className="space-y-1 font-serif text-sm">
                    <li><span className="text-muted-foreground">Målområde:</span> {valtOmrade?.titel}</li>
                    <li><span className="text-muted-foreground">Affärsmål:</span> {valtAffars?.titel}</li>
                    <li><span className="text-muted-foreground">Titel:</span> {titel || <em>saknas</em>}</li>
                    <li><span className="text-muted-foreground">Nyckeltal:</span> {matt.filter(m => m.namn.trim()).length} st</li>
                    <li><span className="text-muted-foreground">Aktiviteter:</span> {aktiviteter.filter(a => a.titel.trim()).length} st</li>
                  </ul>
                </div>
              </div>
            )}

            {/* Navigering — en tydlig huvudåtgärd per steg */}
            {(() => {
              const sistaSteget = step === STEPS.length - 1;
              const kanSpara = !busy && !hbNejOppen && !!titel.trim() && !!enhetId;
              const tomtValfrittSteg =
                (step === 3 && matt.filter((m) => m.namn.trim()).length === 0) ||
                (step === 4 && aktiviteter.filter((a) => a.titel.trim()).length === 0);
              return (
                <div className="space-y-3 border-t border-border pt-4">
                  {sistaSteget && !verkstad && (
                    <div className="space-y-3 rounded-lg border border-status-green/40 bg-status-green/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="font-sans text-sm font-bold">Har målet ett hållbarhetsperspektiv?</div>
                        <div className="flex gap-2" role="radiogroup" aria-label="Har målet ett hållbarhetsperspektiv?">
                          <Button type="button" size="sm" role="radio" aria-checked={hbSvar === "ja"} variant={hbSvar === "ja" ? "default" : "outline"} onClick={() => { setHbNejOppen(false); setHbSvar("ja"); }}>Ja</Button>
                          <Button type="button" size="sm" role="radio" aria-checked={hbSvar === "nej"} variant={hbSvar === "nej" ? "default" : "outline"} onClick={() => setHbNejOppen(true)}>Nej</Button>
                        </div>
                      </div>
                      {!hbSvar && <p className="font-sans text-xs text-muted-foreground">Behöver besvaras innan målet skickas in.</p>}
                      {hbNejOppen && <HallbarhetAndraTanke enhetId={enhetId} delomradeId={delomradeId || null} utkast={{ titel, beskrivning, aktiviteter: aktiviteter.map((a) => ({ titel: a.titel, beskrivning: a.beskrivning })) }} onNej={() => { setHbSvar("nej"); setHbNejOppen(false); }} onJa={(result) => { setHbSvar("ja"); setHbNejOppen(false); if (result?.omradeId) { setHbOmrade(result.omradeId); setHbText(result.forslag); } }} />}
                      {hbSvar === "ja" && !hbNejOppen && !hb.length && (
                        <div className="grid gap-2 sm:grid-cols-[240px_1fr]">
                          <select aria-label="Hållbarhetsområde" className="rounded-md border bg-background px-3 py-2 font-sans text-sm" value={hbOmrade} onChange={(e) => setHbOmrade(e.target.value)}>
                            <option value="">Välj område…</option>
                            {(hbOmraden.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.namn}</option>)}
                          </select>
                          <div className="space-y-2">
                            <Textarea rows={3} aria-label="På vilket sätt?" value={hbText} onChange={(e) => setHbText(e.target.value)} placeholder="Beskriv hur målet bidrar till området." />
                            <HallbarhetsbidragForslag omradeId={hbOmrade} enhetId={enhetId} delomradeId={delomradeId || null} utkast={{ titel, beskrivning, aktiviteter: aktiviteter.map((a) => ({ titel: a.titel, beskrivning: a.beskrivning })) }} onVal={setHbText} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {sistaSteget && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand-red/30 bg-brand-cream/50 p-4">
                      <Sparkles className="h-5 w-5 shrink-0 text-brand-red" />
                        <div className="min-w-0 flex-1">
                        <div className="font-sans text-sm font-bold">Innan du sparar: få feedback från Rodret</div>
                        <p className="font-sans text-xs text-muted-foreground">
                          Hur målet är uppbyggt, om nyckeltalen är mätbara och rätt valda, om aktiviteterna är rimliga,
                          vad som kan justeras – och ett förslag på omformulering som du kan välja att använda.
                        </p>
                      </div>
                      <Button type="button" onClick={() => setMalkollOppen(true)} disabled={!titel.trim()}>
                        <Sparkles className="mr-1.5 h-4 w-4" /> Ge mig feedback på målet
                      </Button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button variant="ghost" onClick={() => (step === 0 && verkstad ? verkstad.onAvbryt() : setStep(Math.max(0, step - 1)))} disabled={step === 0 && !verkstad}>
                      <ArrowLeft className="mr-1.5 h-4 w-4" /> {step === 0 && verkstad ? "Avbryt" : "Föregående"}
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                      {step === 2 && atergaTillSteg !== null && (
                        <Button variant="outline" disabled={!canNext()} onClick={() => { setStep(atergaTillSteg); setAtergaTillSteg(null); }}>
                          Tillbaka till {STEPS[atergaTillSteg].label.toLowerCase()}
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      )}
                      {step >= 2 && !verkstad && !sistaSteget && (
                        <Button variant="ghost" size="sm" onClick={() => save(false)} disabled={!kanSpara}>
                          <Save className="mr-1.5 h-4 w-4" /> Spara utkast
                        </Button>
                      )}
                      {!sistaSteget ? (
                        <Button
                          size={tomtValfrittSteg ? "default" : "lg"}
                          variant={tomtValfrittSteg ? "outline" : "default"}
                          onClick={() => setStep(step + 1)}
                          disabled={!canNext()}
                        >
                          {tomtValfrittSteg ? "Hoppa över steget" : `Nästa: ${STEPS[step + 1].label}`}
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      ) : verkstad ? (
                        <Button size="lg" onClick={() => save(true)} disabled={!kanSpara}>
                          <Save className="mr-1.5 h-4 w-4" />
                          {busy ? "Sparar…" : "Spara målet i verkstaden"}
                        </Button>
                      ) : (
                        <>
                          <Button variant="outline" onClick={() => save(true)} disabled={!kanSpara}>
                            <Send className="mr-1.5 h-4 w-4" /> Spara och skicka in direkt
                          </Button>
                          <Button size="lg" onClick={() => save(false)} disabled={!kanSpara}>
                            <Save className="mr-1.5 h-4 w-4" /> {busy ? "Sparar…" : "Spara som utkast"}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {step >= 2 && !sistaSteget && (
                    <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
                      <span>Klar redan nu? Du kan komplettera nyckeltal och aktiviteter senare.</span>
                      <button
                        type="button"
                        onClick={() => save(!!verkstad)}
                        disabled={!kanSpara}
                        className="font-sans font-bold text-brand-red underline underline-offset-2 hover:opacity-80 disabled:opacity-40"
                      >
                        Spara målet direkt
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}


          </CardContent>
        </Card>
      </Wrap>
      <Dialog open={!!sparat} onOpenChange={(o) => { if (!o && sparat) navigate({ to: "/mal/$malId", params: { malId: sparat.malId } }); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-lg p-6 sm:p-8">
          <DialogHeader className="items-center gap-3 text-center sm:text-center">
            <span aria-hidden="true" className="grid h-20 w-20 place-items-center rounded-full bg-brand-red/10 text-5xl">🎉</span>
            <DialogTitle className="font-hand text-4xl text-brand-red">Snyggt jobbat!</DialogTitle>
            <DialogDescription className="text-base font-semibold text-foreground">
              Ert mål är registrerat{sparat?.skickat ? " och inskickat för granskning." : " som utkast."}
            </DialogDescription>
          </DialogHeader>
          <p className="break-words text-center text-base font-semibold text-foreground">{sparat?.titel}</p>
          <p className="text-center text-sm text-muted-foreground">
            {sparat?.skickat
              ? "Målet ligger nu hos Målgranskarna för granskning."
              : "Målet är ännu inte inskickat till Målgranskarna. Öppna målet och välj Skicka in för granskning när ni är klara."}
          </p>
          <div className="mt-2 grid gap-3">
            <Button size="lg" onClick={nyttMal}>
              <Plus className="mr-2 h-4 w-4" /> Registrera nästa mål
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => sparat && navigate({ to: "/mal/$malId", params: { malId: sparat.malId } })}>
              <Target className="mr-2 h-4 w-4" /> Öppna det registrerade målet
            </Button>
            <Button variant="ghost" onClick={() => navigate({ to: "/mal" })}>Till mina mål</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function StegRubrik({ nr, rubrik, children }: { nr: number; rubrik: string; children: React.ReactNode }) {
  const Icon = STEPS[nr - 1].icon;
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h2 className="font-sans text-lg font-bold">Steg {nr}: {rubrik}</h2>
        <p className="font-serif text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
