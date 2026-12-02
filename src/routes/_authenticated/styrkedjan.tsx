import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, Fragment, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { useScope } from "@/lib/scope-context";

import { PageHeader, PageContent } from "@/components/page-header";
import { TrafikljusDot } from "@/components/trafikljus";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchOrganisationsenheter,
  fetchMalomraden,
  fetchAffarsplansmal,
  fetchVerksamhetsmal,
  descendantsOf,
  MAL_STATUS_LABEL,
  type Organisationsenhet,
  type Verksamhetsmal,
  type Malomrade,
  type Affarsplansmal,
} from "@/lib/data";
import type { Trafikljus, AktivitetStatus } from "@/lib/types";
import { AKTIVITET_LABEL } from "@/lib/types";
import { Building2, AlertTriangle, ChevronDown, Download, FileText, FileSpreadsheet, Image as ImageIcon, FileDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import {
  exporteraPng, exporteraPdf, exporteraExcel, exporteraWord,
  type ExportData,
} from "@/lib/styrkedjan-export";

export const Route = createFileRoute("/_authenticated/styrkedjan")({
  component: StyrkedjanPage,
});

const AR = 2026;

/* ── Sida ─────────────────────────────────────────────────────── */

type ChipFilter = "alla" | "luckor" | "rod" | "gul" | "gron" | "otaggat";

function StyrkedjanPage() {
  const { scope, loading: scopeLoading } = useScope();
  const [valdEnhet, setValdEnhet] = useState<string>("__alla");
  const senasteScope = useRef<string | null>(null);

  // Landa på chefens egen enhet (global scope) i stället för hela Organisationen.
  useEffect(() => {
    if (scopeLoading) return;
    const globalt = scope.mode === "enhet" ? scope.enhetId : "__alla";
    if (senasteScope.current === globalt) return;
    senasteScope.current = globalt;
    setValdEnhet(globalt);
  }, [scopeLoading, scope]);

  const [inkluderaUnder, setInkluderaUnder] = useState(true);
  const [chip, setChip] = useState<ChipFilter>("alla");
  const [visaLuckor, setVisaLuckor] = useState(false);
  const [expandSignal, setExpandSignal] = useState<{ open: boolean; n: number }>({ open: true, n: 0 });
  const [exportPagar, setExportPagar] = useState<null | "png" | "pdf" | "word" | "excel">(null);
  const treeRef = useRef<HTMLDivElement>(null);

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const omraden = useQuery({ queryKey: ["malomrade", AR], queryFn: () => fetchMalomraden(AR) });
  const affars = useQuery({ queryKey: ["affarsplansmal", AR], queryFn: () => fetchAffarsplansmal(AR) });
  const mal = useQuery({ queryKey: ["verksamhetsmal", AR], queryFn: () => fetchVerksamhetsmal(AR) });

  const enhetById = useMemo(
    () => new Map((orgs.data ?? []).map((o) => [o.id, o])),
    [orgs.data],
  );

  const synligaEnhetIds = useMemo(() => {
    if (valdEnhet === "__alla") return null;
    if (!inkluderaUnder) return new Set([valdEnhet]);
    return descendantsOf(valdEnhet, orgs.data ?? []);
  }, [valdEnhet, inkluderaUnder, orgs.data]);

  // Steg 1: filtrera på enhet (för analyspanelen)
  const enhetsMal = useMemo(() => {
    const alla = mal.data ?? [];
    if (!synligaEnhetIds) return alla;
    return alla.filter((m) => synligaEnhetIds.has(m.enhet_id));
  }, [mal.data, synligaEnhetIds]);

  const malIds = useMemo(() => enhetsMal.map((m) => m.id), [enhetsMal]);
  const detaljer = useQuery({
    queryKey: ["styrkedjan-detaljer-bulk", AR, malIds.join(",")],
    queryFn: () => fetchBulkDetaljer(malIds, AR),
    enabled: malIds.length > 0,
  });

  // Beräkna luckor (på hela enhetens data, oberoende av chip)
  const luckor = useMemo(() => {
    const affarsUtanMal = (affars.data ?? []).filter(
      (a) => !enhetsMal.some((m) => m.affarsplansmal_id === a.id),
    );
    const malUtanNyckeltal = enhetsMal.filter(
      (m) => (detaljer.data?.[m.id]?.matt ?? []).length === 0,
    );
    const malUtanAktivitet = enhetsMal.filter(
      (m) => (detaljer.data?.[m.id]?.aktiviteter ?? []).length === 0,
    );
    const malUtanAffars = enhetsMal.filter((m) => !m.affarsplansmal_id);
    return { affarsUtanMal, malUtanNyckeltal, malUtanAktivitet, malUtanAffars };
  }, [affars.data, enhetsMal, detaljer.data]);

  const antalLuckor =
    luckor.affarsUtanMal.length +
    luckor.malUtanNyckeltal.length +
    luckor.malUtanAktivitet.length +
    luckor.malUtanAffars.length;

  // ── Analys ──────────────────────────────────────────────────────
  const analys = useMemo(() => {
    const det = detaljer.data ?? {};
    // Täckning: hur många målområden har minst ett verksamhetsmål?
    const omradenMedMal = new Set<string>();
    for (const m of enhetsMal) {
      const a = (affars.data ?? []).find((x) => x.id === m.affarsplansmal_id);
      if (a?.malomrade_id) omradenMedMal.add(a.malomrade_id);
    }

    // Status-hälsa (senaste trafikljus per mål)
    let gron = 0, gul = 0, rod = 0, otaggat = 0;
    for (const m of enhetsMal) {
      const tl = det[m.id]?.senasteTrafikljus;
      if (tl === "gron") gron++;
      else if (tl === "gul") gul++;
      else if (tl === "rod") rod++;
      else otaggat++;
    }

    // Aktivitetsprogress
    let aktKlara = 0, aktTotalt = 0;
    for (const m of enhetsMal) {
      for (const a of det[m.id]?.aktiviteter ?? []) {
        aktTotalt++;
        if (a.status === "klar") aktKlara++;
      }
    }

    // Fördelning per målområde
    const fordelning = (omraden.data ?? []).map((o) => {
      const affarsIds = new Set((affars.data ?? []).filter((a) => a.malomrade_id === o.id).map((a) => a.id));
      const antal = enhetsMal.filter((m) => m.affarsplansmal_id && affarsIds.has(m.affarsplansmal_id)).length;
      return { omrade: o, antal };
    });
    const totalMedOmrade = fordelning.reduce((s, f) => s + f.antal, 0);

    // Avvikelse: mål grönt men aktiviteter röda/pausade
    let avvikelser = 0;
    for (const m of enhetsMal) {
      const tl = det[m.id]?.senasteTrafikljus;
      const akt = det[m.id]?.aktiviteter ?? [];
      const harTroligProblem = akt.some((a) => a.status === "pausad" || a.status === "ej_pabörjad");
      if (tl === "gron" && harTroligProblem && akt.length > 0) avvikelser++;
    }

    return {
      omradenMedMal: omradenMedMal.size,
      omradenTotalt: (omraden.data ?? []).length,
      gron, gul, rod, otaggat,
      aktKlara, aktTotalt,
      fordelning, totalMedOmrade,
      avvikelser,
    };
  }, [enhetsMal, detaljer.data, omraden.data, affars.data]);

  // Steg 2: applicera chip-filter för tabellvisning
  const filtreradeMal = useMemo(() => {
    const det = detaljer.data ?? {};
    switch (chip) {
      case "alla": return enhetsMal;
      case "rod": return enhetsMal.filter((m) => det[m.id]?.senasteTrafikljus === "rod");
      case "gul": return enhetsMal.filter((m) => det[m.id]?.senasteTrafikljus === "gul");
      case "gron": return enhetsMal.filter((m) => det[m.id]?.senasteTrafikljus === "gron");
      case "otaggat": return enhetsMal.filter((m) => !det[m.id]?.senasteTrafikljus);
      case "luckor": {
        const luckIds = new Set<string>([
          ...luckor.malUtanNyckeltal.map((m) => m.id),
          ...luckor.malUtanAktivitet.map((m) => m.id),
          ...luckor.malUtanAffars.map((m) => m.id),
        ]);
        return enhetsMal.filter((m) => luckIds.has(m.id));
      }
    }
  }, [enhetsMal, chip, detaljer.data, luckor]);

  const rader = useMemo(() => {
    return byggRader(omraden.data ?? [], affars.data ?? [], filtreradeMal);
  }, [omraden.data, affars.data, filtreradeMal]);

  const enhetLabel =
    valdEnhet === "__alla"
      ? "Hela organisationen"
      : enhetById.get(valdEnhet)?.namn ?? "Enhet";

  const byggExportData = useCallback((): ExportData => ({
    ar: AR,
    enhetLabel,
    omraden: omraden.data ?? [],
    affars: affars.data ?? [],
    mal: enhetsMal,
    enhetById,
    detaljer: detaljer.data ?? {},
  }), [enhetLabel, omraden.data, affars.data, enhetsMal, enhetById, detaljer.data]);

  const kor = async (typ: "png" | "pdf" | "word" | "excel") => {
    setExportPagar(typ);
    try {
      if (typ === "png" || typ === "pdf" || typ === "word") {
        // Fäll ut hela kedjan så bilden innehåller allt
        setExpandSignal((s) => ({ open: true, n: s.n + 1 }));
        await new Promise((r) => setTimeout(r, 400));
      }
      const data = byggExportData();
      if (typ === "png") {
        if (!treeRef.current) throw new Error("Trädet är inte klart att exportera ännu.");
        await exporteraPng(treeRef.current, data);
      } else if (typ === "pdf") {
        if (!treeRef.current) throw new Error("Trädet är inte klart att exportera ännu.");
        await exporteraPdf(treeRef.current, data);
      } else if (typ === "excel") {
        exporteraExcel(data);
      } else {
        await exporteraWord(data, treeRef.current);
      }
      toast.success("Export klar");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Exporten misslyckades");
    } finally {
      setExportPagar(null);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Följ upp din verksamhet"
        title="Den röda tråden"
        description="Så går det längs hela kedjan – från målområde och affärsmål till era verksamhetsmål med senaste trafikljus. Klicka på ett mål för att öppna det."
      />
      <PageContent>
        <div className="mb-4">
          <Link to="/uppfoljningar" search={{}} className="inline-flex items-center gap-1 font-sans text-sm font-semibold text-muted-foreground hover:text-foreground">
            ← Tillbaka till Följ upp verksamheten
          </Link>
        </div>
        {/* Toolbar */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Select value={valdEnhet} onValueChange={setValdEnhet}>
            <SelectTrigger className="h-9 w-[300px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-[60vh]">
              <SelectItem value="__alla">Hela organisationen</SelectItem>
              {flatEnheter(orgs.data ?? []).map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {"\u00A0".repeat((e.niva - 1) * 2)}{e.namn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Switch
              id="inkl-under"
              checked={inkluderaUnder}
              onCheckedChange={setInkluderaUnder}
              disabled={valdEnhet === "__alla"}
            />
            <Label htmlFor="inkl-under" className="cursor-pointer text-sm text-muted-foreground">
              Inkludera underenheter
            </Label>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {enhetsMal.length} verksamhetsmål
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" disabled={!!exportPagar}>
                  {exportPagar ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 h-4 w-4" />
                  )}
                  Exportera
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Ladda ner röda tråden</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => kor("word")}>
                  <FileText className="mr-2 h-4 w-4 text-brand-red" />
                  Word (.docx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => kor("pdf")}>
                  <FileDown className="mr-2 h-4 w-4 text-brand-red" />
                  PDF (A3 liggande)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => kor("png")}>
                  <ImageIcon className="mr-2 h-4 w-4 text-brand-red" />
                  Bild (.png)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => kor("excel")}>
                  <FileSpreadsheet className="mr-2 h-4 w-4 text-brand-red" />
                  Excel (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Tre nyckeltal */}
        <div className="mb-5 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
          <NyckelStat
            label="Målområden med mål"
            value={`${analys.omradenMedMal}/${analys.omradenTotalt}`}
          />
          <NyckelStat
            label="Mål på rätt spår"
            value={`${analys.gron}/${analys.gron + analys.gul + analys.rod + analys.otaggat}`}
          />
          <NyckelStat
            label="Aktiviteter klara"
            value={`${analys.aktTotalt > 0 ? Math.round((analys.aktKlara / analys.aktTotalt) * 100) : 0}%`}
            hint={`${analys.aktKlara} av ${analys.aktTotalt}`}
          />
        </div>

        {/* Luckor – hopfällbart */}
        {antalLuckor > 0 && (
          <div className="mb-5 rounded-xl border border-border bg-card">
            <button
              type="button"
              onClick={() => setVisaLuckor((v) => !v)}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span className="font-semibold">{antalLuckor} luckor i kedjan</span>
              <span className="text-muted-foreground">— saknade kopplingar, nyckeltal och aktiviteter</span>
              <ChevronDown
                className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", visaLuckor && "rotate-180")}
              />
            </button>
            {visaLuckor && (
              <div className="grid gap-2 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-4">
                <LuckaKort antal={luckor.affarsUtanMal.length} text="affärsmål saknar verksamhetsmål" />
                <LuckaKort antal={luckor.malUtanAffars.length} text="verksamhetsmål saknar affärsmål" />
                <LuckaKort antal={luckor.malUtanNyckeltal.length} text="verksamhetsmål saknar nyckeltal" />
                <LuckaKort antal={luckor.malUtanAktivitet.length} text="verksamhetsmål saknar aktiviteter" />
              </div>
            )}
          </div>
        )}

        {/* Filterchips */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Chip active={chip === "alla"} onClick={() => setChip("alla")}>Alla ({enhetsMal.length})</Chip>
          <Chip active={chip === "gron"} onClick={() => setChip("gron")} dot="var(--color-status-green)">På rätt spår ({analys.gron})</Chip>
          <Chip active={chip === "gul"} onClick={() => setChip("gul")} dot="var(--color-status-yellow)">Risk ({analys.gul})</Chip>
          <Chip active={chip === "rod"} onClick={() => setChip("rod")} dot="var(--color-brand-red)">Kräver åtgärd ({analys.rod})</Chip>
          <Chip active={chip === "otaggat"} onClick={() => setChip("otaggat")}>Utan status ({analys.otaggat})</Chip>
          <Chip active={chip === "luckor"} onClick={() => setChip("luckor")}>
            Med luckor ({new Set([...luckor.malUtanNyckeltal, ...luckor.malUtanAktivitet, ...luckor.malUtanAffars].map((m) => m.id)).size})
          </Chip>
        </div>

        {/* Så här navigerar du i trädet */}
        <div className="mb-3 flex flex-col gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">Så här läser du den röda tråden:</span>{" "}
            Allt är utfällt – läs från vänster till höger, från målområde till aktivitet. Klicka på ett
            målområde eller affärsmål för att fälla ihop det; antalet mål syns ändå på kortet.
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 sm:ml-auto"
            onClick={() =>
              setExpandSignal((s) => ({ open: !s.open, n: s.n + 1 }))
            }
          >
            <ChevronDown
              className={cn("mr-1.5 h-4 w-4 transition-transform", expandSignal.open && "rotate-180")}
            />
            {expandSignal.open ? "Fäll ihop" : "Visa allt"}
          </Button>
        </div>

        {/* Tabell */}
        <div ref={treeRef} className="overflow-x-auto rounded-lg border border-border bg-card">
          <div className="min-w-[1030px]">
            <KolumnHeader />
            <div className="divide-y divide-border">
              {rader.map((omradeBlock) => (
                <OmradeBlock
                  key={omradeBlock.omrade.id}
                  block={omradeBlock}
                  enhetById={enhetById}
                  detaljer={detaljer.data ?? {}}
                  expandSignal={expandSignal}
                />
              ))}
            </div>
            {rader.length === 0 && (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Inga verksamhetsmål matchar valet.
              </div>
            )}
          </div>
        </div>
      </PageContent>

    </>
  );
}

/* ── Nyckeltal & filter ───────────────────────────────────────── */

function NyckelStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-card px-5 py-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-sans text-2xl font-extrabold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Chip({
  active, onClick, dot, children,
}: {
  active: boolean;
  onClick: () => void;
  dot?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
      )}
    >
      {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
      {children}
    </button>
  );
}

function LuckaKort({ antal, text }: { antal: number; text: string }) {
  return (
    <div className={cn(
      "rounded-md border bg-background/70 px-3 py-2 text-xs",
      antal === 0 ? "border-border/60 text-muted-foreground" : "border-amber-300 text-amber-900",
    )}>
      <span className="mr-1.5 text-base font-bold">{antal}</span>
      {text}
    </div>
  );
}


/* ── Kolumnhuvud ──────────────────────────────────────────────── */

const GRID_COLS = "grid grid-cols-[170px_220px_minmax(240px,1fr)_200px_200px]";


function KolumnHeader() {
  const labels = ["Målområde", "Affärsmål", "Verksamhetsmål", "Nyckeltal", "Aktiviteter"];
  return (
    <div className={cn(GRID_COLS, "border-b-2 border-border bg-muted/40")}>
      {labels.map((label) => (
        <div key={label} className="px-3 py-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ── Rader per målområde ──────────────────────────────────────── */

type Rad = {
  omrade: Malomrade;
  affarsRader: { affars: Affarsplansmal | null; mal: Verksamhetsmal[] }[];
  totalMal: number;
};

function byggRader(
  omraden: Malomrade[],
  affars: Affarsplansmal[],
  mal: Verksamhetsmal[],
): Rad[] {
  const affarsById = new Map(affars.map((a) => [a.id, a]));

  // affars_id -> Verksamhetsmål[]
  const malPerAffars = new Map<string, Verksamhetsmal[]>();
  const malUtanAffars: Verksamhetsmal[] = [];
  for (const m of mal) {
    if (m.affarsplansmal_id && affarsById.has(m.affarsplansmal_id)) {
      const arr = malPerAffars.get(m.affarsplansmal_id) ?? [];
      arr.push(m);
      malPerAffars.set(m.affarsplansmal_id, arr);
    } else {
      malUtanAffars.push(m);
    }
  }

  // Gruppera affärsmål per målområde – visa ALLA affärsmål, även utan verksamhetsmål
  const affarsPerOmrade = new Map<string, Affarsplansmal[]>();
  for (const a of affars) {
    const key = a.malomrade_id ?? "__utan_omrade";
    const arr = affarsPerOmrade.get(key) ?? [];
    arr.push(a);
    affarsPerOmrade.set(key, arr);
  }

  const rader: Rad[] = [];
  for (const o of omraden) {
    const aRader = affarsPerOmrade.get(o.id) ?? [];
    // Visa målområdet även om det saknar affärsmål (fast box)
    const affarsRader = aRader.length > 0
      ? aRader.map((a) => ({
          affars: a,
          mal: (malPerAffars.get(a.id) ?? []).sort((x, y) => x.titel.localeCompare(y.titel, "sv")),
        }))
      : [{ affars: null, mal: [] as Verksamhetsmal[] }];
    rader.push({
      omrade: o,
      affarsRader,
      totalMal: affarsRader.reduce((s, r) => s + Math.max(1, r.mal.length), 0),
    });
  }

  if (malUtanAffars.length > 0) {
    const syntOmrade: Malomrade = {
      id: "__utan",
      titel: "Övrigt",
      beskrivning: null,
      farg: "#94a3b8",
      ar: AR,
      sortering: 999,
    };
    rader.push({
      omrade: syntOmrade,
      affarsRader: [{ affars: null, mal: malUtanAffars }],
      totalMal: malUtanAffars.length,
    });
  }

  return rader;
}

function OmradeBlock({
  block, enhetById, detaljer, expandSignal,
}: {
  block: Rad;
  enhetById: Map<string, Organisationsenhet>;
  detaljer: BulkDetaljer;
  expandSignal: { open: boolean; n: number };
}) {
  const farg = block.omrade.farg ?? "#94a3b8";

  const [oppen, setOppen] = useState(true);
  const [oppnaAffars, setOppnaAffars] = useState<Set<string>>(
    () => new Set(block.affarsRader.map((r) => r.affars?.id).filter((id): id is string => !!id)),
  );
  const toggleAffars = (id: string) =>
    setOppnaAffars((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  useEffect(() => {
    if (expandSignal.n === 0) return;
    setOppen(expandSignal.open);
    setOppnaAffars(
      expandSignal.open
        ? new Set(block.affarsRader.map((r) => r.affars?.id).filter((id): id is string => !!id))
        : new Set(),
    );
  }, [expandSignal, block.affarsRader]);

  const affarsOppen = (rad: Rad["affarsRader"][number]) =>
    rad.affars ? oppnaAffars.has(rad.affars.id) : true;
  const radSpan = (rad: Rad["affarsRader"][number]) =>
    affarsOppen(rad) ? Math.max(1, rad.mal.length) : 1;
  const totalRader = oppen
    ? Math.max(1, block.affarsRader.reduce((s, r) => s + radSpan(r), 0))
    : 1;
  const antalMalIOmrade = block.affarsRader.reduce((s, r) => s + r.mal.length, 0);


  const containerRef = useRef<HTMLDivElement>(null);
  const omradeRef = useRef<HTMLDivElement | null>(null);
  const affarsRefs = useRef(new Map<string, HTMLDivElement>());
  const malRefs = useRef(new Map<string, HTMLDivElement>());
  const nyckeltalRefs = useRef(new Map<string, HTMLDivElement>());
  const aktivitetRefs = useRef(new Map<string, HTMLDivElement>());

  const [paths, setPaths] = useState<string[]>([]);
  const [dims, setDims] = useState({ w: 0, h: 0 });

  const setOmradeRef = useCallback((el: HTMLDivElement | null) => {
    omradeRef.current = el;
  }, []);
  const setMapRef = (map: React.MutableRefObject<Map<string, HTMLDivElement>>, id: string) =>
    (el: HTMLDivElement | null) => {
      if (el) map.current.set(id, el);
      else map.current.delete(id);
    };

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      const cr = container.getBoundingClientRect();
      setDims({ w: cr.width, h: cr.height });

      const OVERLAP = 6; // extra pixlar in i kortet så linjer möter dekor-borders
      const anchor = (el: HTMLElement | null | undefined, side: "left" | "right") => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: (side === "left" ? r.left + OVERLAP : r.right - OVERLAP) - cr.left,
          y: (r.top + r.bottom) / 2 - cr.top,
        };
      };

      const elbow = (
        a: { x: number; y: number },
        b: { x: number; y: number },
      ) => {
        if (Math.abs(a.y - b.y) < 0.5) return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
        const midX = (a.x + b.x) / 2;
        return `M ${a.x} ${a.y} H ${midX} V ${b.y} H ${b.x}`;
      };

      const ps: string[] = [];
      const omrRight = anchor(omradeRef.current, "right");

      for (const rad of block.affarsRader) {
        // Saknas affärsmål → ingen röd tråd för dessa mål
        if (!rad.affars) continue;

        const affarsEl = affarsRefs.current.get(rad.affars.id);
        const affarsLeft = anchor(affarsEl, "left");
        const affarsRight = anchor(affarsEl, "right");

        // Målområde → Affärsmål (bara om målområdet är verkligt)
        if (block.omrade.id !== "__utan" && omrRight && affarsLeft) {
          ps.push(elbow(omrRight, affarsLeft));
        }

        for (const m of rad.mal) {
          const malEl = malRefs.current.get(m.id);
          const malLeft = anchor(malEl, "left");
          const malRight = anchor(malEl, "right");

          // Affärsmål → Verksamhetsmål
          if (affarsRight && malLeft) {
            ps.push(elbow(affarsRight, malLeft));
          }

          // Verksamhetsmål → Nyckeltal (bara om nyckeltal finns)
          const hasNyckeltal = (detaljer[m.id]?.matt ?? []).length > 0;
          const hasAktivitet = (detaljer[m.id]?.aktiviteter ?? []).length > 0;

          const nEl = nyckeltalRefs.current.get(m.id);
          const nLeft = hasNyckeltal ? anchor(nEl, "left") : null;
          const nRight = hasNyckeltal ? anchor(nEl, "right") : null;
          if (malRight && nLeft) {
            ps.push(elbow(malRight, nLeft));
          }

          // Verksamhetsmål/Nyckeltal → Aktivitet (bara om aktivitet finns)
          const aEl = aktivitetRefs.current.get(m.id);
          const aLeft = hasAktivitet ? anchor(aEl, "left") : null;
          if (aLeft) {
            const source = nRight ?? malRight;
            if (source) ps.push(elbow(source, aLeft));
          }
        }
      }
      setPaths(ps);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [block, detaljer, oppen, oppnaAffars]);

  return (
    <div
      ref={containerRef}
      className={cn(GRID_COLS, "relative")}
      style={{
        gridTemplateRows: `repeat(${totalRader}, minmax(0, auto))`,
      }}
    >
      {/* SVG overlay med röda tråden */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        width={dims.w || "100%"}
        height={dims.h || "100%"}
      >
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="var(--brand-red)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>

      {/* Målområde */}
      <div
        className="relative z-10 flex items-start border-r border-border p-3"
        style={{ gridRow: `span ${totalRader}`, background: `${farg}0d` }}
      >
        <div ref={setOmradeRef} className="relative w-full">
          <OmradeKort
            omrade={block.omrade}
            farg={farg}
            oppen={oppen}
            onToggle={() => setOppen((v) => !v)}
            antalAffars={block.affarsRader.filter((r) => r.affars).length}
            antalMal={antalMalIOmrade}
          />
        </div>
      </div>

      {!oppen && <div className="relative z-10" style={{ gridColumn: "span 4" }} />}

      {oppen && block.affarsRader.map((rad, ai) => (
        <Fragment key={rad.affars?.id ?? `syn-${ai}`}>
          {/* Affärsmål */}
          <div
            className="relative z-10 flex items-center border-r border-border p-3"
            style={{ gridRow: `span ${radSpan(rad)}`, background: `${farg}05` }}
          >
            {rad.affars ? (
              <div ref={setMapRef(affarsRefs, rad.affars.id)} className="relative w-full">
                <AffarsplansmalKort
                  affars={rad.affars}
                  oppen={affarsOppen(rad)}
                  onToggle={() => toggleAffars(rad.affars!.id)}
                  antalMal={rad.mal.length}
                />
              </div>
            ) : (
              <div className="text-xs italic text-muted-foreground">
                Utan affärsmål
              </div>
            )}
          </div>

          {!affarsOppen(rad) || rad.mal.length === 0 ? (
            <div className="relative z-10" style={{ gridColumn: "span 3" }} />
          ) : (
            rad.mal.map((m) => (
              <Fragment key={m.id}>
                <div className="relative z-10 flex items-center border-r border-border p-3">
                  <div ref={setMapRef(malRefs, m.id)} className="relative w-full">
                    <VerksamhetsmalKort
                      mal={m}
                      enhetById={enhetById}
                      trafikljus={detaljer[m.id]?.senasteTrafikljus ?? null}
                    />
                  </div>
                </div>
                <div className="relative z-10 flex items-center border-r border-border p-3">
                  <div ref={setMapRef(nyckeltalRefs, m.id)} className="relative w-full">
                    <NyckeltalCell nyckeltal={detaljer[m.id]?.matt ?? []} malId={m.id} />
                  </div>
                </div>
                <div className="relative z-10 flex items-center p-3">
                  <div ref={setMapRef(aktivitetRefs, m.id)} className="relative w-full">
                    <AktiviteterCell aktiviteter={detaljer[m.id]?.aktiviteter ?? []} malId={m.id} />
                  </div>
                </div>
              </Fragment>
            ))
          )}
        </Fragment>
      ))}
    </div>
  );
}


/* ── Kort per kolumn ──────────────────────────────────────────── */

function OmradeKort({
  omrade, farg, oppen, onToggle, antalAffars, antalMal,
}: {
  omrade: Malomrade;
  farg: string;
  oppen: boolean;
  onToggle: () => void;
  antalAffars: number;
  antalMal: number;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={oppen}
      className="block w-full rounded-md border-2 bg-background px-3 py-2 text-left shadow-sm transition-all hover:shadow-md hover:brightness-105"
      style={{ borderColor: farg }}
    >
      <div className="mb-1 flex items-center gap-2">
        <span className="h-1 w-8 rounded-full" style={{ background: farg }} />
        <ChevronDown
          className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", oppen && "rotate-180")}
        />
      </div>
      <div className="font-sans text-sm font-bold leading-snug">
        {omrade.titel}
      </div>
      {omrade.beskrivning && (
        <div className="mt-1 line-clamp-3 text-xs text-muted-foreground">
          {rikTextTillPlain(omrade.beskrivning)}
        </div>
      )}
      <div className="mt-1.5 text-[11px] text-muted-foreground">
        {antalAffars} affärsmål · {antalMal} verksamhetsmål
      </div>
    </button>
  );
}

function AffarsplansmalKort({
  affars, oppen, onToggle, antalMal,
}: {
  affars: Affarsplansmal;
  oppen: boolean;
  onToggle: () => void;
  antalMal: number;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={oppen}
      disabled={antalMal === 0}
      className={cn(
        "block w-full rounded-md border border-border bg-background px-3 py-2 text-left shadow-sm transition-all",
        antalMal > 0 ? "hover:border-brand-red/50 hover:shadow-md" : "opacity-70",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-sans text-sm font-semibold leading-snug">
            {affars.titel}
          </div>
          {affars.beskrivning && (
            <div className="mt-1 line-clamp-4 text-xs text-muted-foreground">
              {rikTextTillPlain(affars.beskrivning)}
            </div>
          )}
          <div className="mt-1.5 text-[11px] text-muted-foreground">
            {antalMal} verksamhetsmål
          </div>
        </div>
        {antalMal > 0 && (
          <ChevronDown
            className={cn("mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform", oppen && "rotate-180")}
          />
        )}
      </div>
    </button>
  );
}

function VerksamhetsmalKort({
  mal, enhetById, trafikljus,
}: {
  mal: Verksamhetsmal;
  enhetById: Map<string, Organisationsenhet>;
  trafikljus: Trafikljus | null;
}) {
  const enhet = enhetById.get(mal.enhet_id);
  const tlBorder: Record<string, string> = {
    gron: "border-l-4 border-l-status-green",
    gul: "border-l-4 border-l-status-yellow",
    rod: "border-l-4 border-l-brand-red",
  };
  const kant = trafikljus ? tlBorder[trafikljus] ?? "" : "";
  return (
    <Link
      to="/mal/$malId"
      params={{ malId: mal.id }}
      className={cn(
        "block rounded-md border border-border bg-background px-3 py-2 shadow-sm transition-all hover:border-brand-red/50 hover:shadow-md",
        kant,
      )}
    >
      <div className="mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        <Building2 className="h-3 w-3" />
        <span className="truncate">{enhet?.namn ?? "–"}</span>
      </div>
      <div className="font-sans text-sm font-semibold leading-snug">
        {mal.titel}
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <StatusBadge status={mal.status} />
        {trafikljus && <TrafikljusDot status={trafikljus} />}
      </div>
    </Link>
  );
}

function NyckeltalCell({
  nyckeltal, malId,
}: {
  nyckeltal: BulkDetaljer[string]["matt"];
  malId: string;
}) {
  return (
    <div className="space-y-1.5">
      {nyckeltal.length === 0 ? (
        null
      ) : (
        nyckeltal.map((n) => (
          <Link
            key={n.id}
            to="/mal/$malId"
            params={{ malId }}
            className="block rounded-md border border-border bg-background px-2.5 py-1.5 text-xs shadow-sm transition-all hover:border-brand-red/50 hover:shadow-md"
          >
            <div className="font-semibold leading-snug">{n.namn}</div>
            {n.malvarde != null && (
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                mål: {n.malvarde}{n.enhet_text ? ` ${n.enhet_text}` : ""}
              </div>
            )}
          </Link>
        ))
      )}
      
    </div>
  );
}

function AktiviteterCell({
  aktiviteter, malId,
}: {
  aktiviteter: BulkDetaljer[string]["aktiviteter"];
  malId: string;
}) {
  return (
    <div className="space-y-1.5">
      {aktiviteter.length === 0 ? (
        null
      ) : (
        aktiviteter.map((a) => (
          <Link
            key={a.id}
            to="/mal/$malId"
            params={{ malId }}
            className="block rounded-md border border-border bg-background px-2.5 py-1.5 text-xs shadow-sm transition-all hover:border-brand-red/50 hover:shadow-md"
          >
            <div className="font-semibold leading-snug">{a.titel}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <AktivitetsStatusDot status={a.status} />
              {AKTIVITET_LABEL[a.status] ?? a.status}
            </div>
          </Link>
        ))
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Verksamhetsmal["status"] }) {
  const tone: Record<Verksamhetsmal["status"], string> = {
    utkast: "bg-muted text-muted-foreground",
    inskickad: "bg-status-yellow-bg text-[color:oklch(0.4_0.13_85)]",
    godkand: "bg-status-green-bg text-status-green",
    avvisad: "bg-status-red-bg text-brand-red",
  };
  return (
    <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", tone[status])}>
      {MAL_STATUS_LABEL[status]}
    </span>
  );
}

function AktivitetsStatusDot({ status }: { status: AktivitetStatus }) {
  const tone: Record<AktivitetStatus, string> = {
    ej_pabörjad: "bg-muted-foreground/40",
    pagaende: "bg-status-yellow",
    klar: "bg-status-green",
    pausad: "bg-muted-foreground/30",
  };
  return <span className={cn("inline-block h-1.5 w-1.5 rounded-full", tone[status])} />;
}

/* ── Bulk-detaljer ────────────────────────────────────────────── */

type BulkDetaljer = Record<string, {
  matt: { id: string; namn: string; enhet_text: string | null; malvarde: number | null }[];
  aktiviteter: { id: string; titel: string; status: AktivitetStatus }[];
  senasteTrafikljus: Trafikljus | null;
}>;

async function fetchBulkDetaljer(malIds: string[], ar: number): Promise<BulkDetaljer> {
  if (malIds.length === 0) return {};
  const [mattRes, aktRes, uppfRes] = await Promise.all([
    supabase.from("matt").select("id, mal_id, namn, enhet_text, malvarde, sortering")
      .in("mal_id", malIds).order("sortering"),
    supabase.from("aktivitet").select("id, mal_id, titel, status, deadline")
      .in("mal_id", malIds).order("deadline", { nullsFirst: false }),
    supabase.from("uppfoljning").select("mal_id, status, period, ar")
      .in("mal_id", malIds).eq("ar", ar).order("period", { ascending: false }),
  ]);

  const result: BulkDetaljer = {};
  for (const id of malIds) result[id] = { matt: [], aktiviteter: [], senasteTrafikljus: null };
  for (const m of mattRes.data ?? []) {
    result[m.mal_id]?.matt.push({
      id: m.id, namn: m.namn, enhet_text: m.enhet_text, malvarde: m.malvarde,
    });
  }
  for (const a of aktRes.data ?? []) {
    result[a.mal_id]?.aktiviteter.push({
      id: a.id, titel: a.titel, status: a.status as AktivitetStatus,
    });
  }
  for (const u of uppfRes.data ?? []) {
    if (result[u.mal_id] && result[u.mal_id].senasteTrafikljus == null) {
      result[u.mal_id].senasteTrafikljus = u.status as Trafikljus;
    }
  }
  return result;
}

/* ── Hjälpare ─────────────────────────────────────────────────── */

function flatEnheter(orgs: Organisationsenhet[]): Organisationsenhet[] {
  // Djupförsta traversal så att indenteringen matchar trädet
  const byParent = new Map<string | null, Organisationsenhet[]>();
  for (const o of orgs) {
    const arr = byParent.get(o.parent_id) ?? [];
    arr.push(o);
    byParent.set(o.parent_id, arr);
  }
  for (const arr of byParent.values()) {
    arr.sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn, "sv"));
  }
  const out: Organisationsenhet[] = [];
  const walk = (parentId: string | null) => {
    for (const o of byParent.get(parentId) ?? []) {
      out.push(o);
      walk(o.id);
    }
  };
  walk(null);
  return out;
}

// Referens som förhindrar TS-varning om Trafikljus-dot skulle användas externt

