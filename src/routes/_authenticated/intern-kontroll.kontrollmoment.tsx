import { rikTextTillPlain } from "@/lib/rik-text";
import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchPlaner,
  fetchRisker,
  fetchKontrollmomentForPlan,
  fetchAtgarderForPlan,
  fetchUtforandenForKm,
  kmGenomforandeStatus,
  KM_GENOMFORANDE_LABEL,
  rikstniva,
  RISK_NIVA_FARG,
  FREKVENS_LABEL,
  FREKVENS_BESKRIVNING,
  KM_STATUS_LABEL,
  type Kontrollmoment,
  type Kontrollutforande,
  type KontrollmomentFrekvens,
  type KontrollmomentStatus,
  type KmGenomforandeStatus,
  type Risk,
} from "@/lib/internkontroll";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  History,
  Settings2,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/intern-kontroll/kontrollmoment")({
  head: () => ({ meta: [
    { title: "Kontrollmoment | Rodret Organisationen" },
    { name: "description", content: "Kontrollmoment och genomförande för vald verksamhet." },
    { property: "og:title", content: "Kontrollmoment | Rodret Organisationen" },
    { property: "og:description", content: "Kontrollmoment och genomförande för vald verksamhet." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { vy?: "attgora" | "alla" } =>
    search.vy === "attgora" || search.vy === "alla" ? { vy: search.vy } : {},
  component: KontrollmomentPage,
});

const STATUS_STIL: Record<KmGenomforandeStatus, string> = {
  forfallen: "bg-red-100 text-red-800 border-red-200",
  snart: "bg-amber-100 text-amber-900 border-amber-200",
  planerad: "bg-sky-100 text-sky-900 border-sky-200",
  klar: "bg-green-100 text-green-800 border-green-200",
  ej_planerad: "bg-muted text-muted-foreground border-border",
  vilande: "bg-muted text-muted-foreground border-border",
};

const STATUS_PRICK: Record<KmGenomforandeStatus, string> = {
  forfallen: "bg-red-500",
  snart: "bg-amber-500",
  planerad: "bg-sky-500",
  klar: "bg-green-500",
  ej_planerad: "bg-muted-foreground/40",
  vilande: "bg-muted-foreground/40",
};


function KontrollmomentPage() {
  const perm = usePermissions();
  const { scopedEnhetIds } = useScope();
  const [ar] = useValtAr();
  const search = Route.useSearch();
  const [vy, setVy] = useState<"attgora" | "alla">(search.vy ?? "attgora");
  useEffect(() => { setVy(search.vy ?? "attgora"); }, [search.vy]);
  const qc = useQueryClient();

  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });
  const synligaPlaner = (planer.data ?? []).filter(
    (p) => scopedEnhetIds.has(p.enhet_id),
  );
  const planIds = synligaPlaner.map((p) => p.id).join(",");

  const risker = useQuery({
    queryKey: ["ik-risker-alla-km", planIds],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchRisker(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const km = useQuery({
    queryKey: ["ik-km-alla", planIds],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchKontrollmomentForPlan(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const kmIds = (km.data ?? []).map((k) => k.id);
  const utforanden = useQuery({
    queryKey: ["ik-utf-alla", kmIds.join(",")],
    queryFn: () => fetchUtforandenForKm(kmIds),
    enabled: kmIds.length > 0,
  });

  const atg = useQuery({
    queryKey: ["ik-atg-alla-km", planIds],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchAtgarderForPlan(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const utfMap = new Map<string, Kontrollutforande[]>();
  for (const u of utforanden.data ?? []) {
    if (!utfMap.has(u.kontrollmoment_id)) utfMap.set(u.kontrollmoment_id, []);
    utfMap.get(u.kontrollmoment_id)!.push(u);
  }

  const kmMap = new Map<string, Kontrollmoment[]>();
  for (const k of km.data ?? []) {
    if (!kmMap.has(k.risk_id)) kmMap.set(k.risk_id, []);
    kmMap.get(k.risk_id)!.push(k);
  }
  const atgRakning = new Map<string, number>();
  for (const a of atg.data ?? []) atgRakning.set(a.risk_id, (atgRakning.get(a.risk_id) ?? 0) + 1);

  const statusFor = (k: Kontrollmoment) =>
    kmGenomforandeStatus(k, utfMap.get(k.id)?.[0]?.utford_datum ?? null);

  const alla = km.data ?? [];
  const antalForsenade = alla.filter((k) => statusFor(k) === "forfallen").length;
  const antalSnart = alla.filter((k) => statusFor(k) === "snart").length;
  const iAr = (utforanden.data ?? []).filter((u) => u.utford_datum.startsWith(String(ar)));
  const antalAvvikelser = iAr.filter((u) => u.avvikelse).length;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["ik-km-alla"] });
    qc.invalidateQueries({ queryKey: ["ik-utf-alla"] });
  };

  const synligaRisker = (risker.data ?? []).filter((r) => {
    if (vy === "alla") return true;
    const list = kmMap.get(r.id) ?? [];
    return list.some((k) =>
      ["forfallen", "snart", "planerad", "ej_planerad"].includes(statusFor(k)),
    );
  });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Nyckeltal
          ikon={<AlertTriangle className="h-4 w-4" />}
          etikett="Försenade kontroller"
          varde={antalForsenade}
          ton={antalForsenade > 0 ? "rod" : "neutral"}
        />
        <Nyckeltal
          ikon={<Clock className="h-4 w-4" />}
          etikett="Snart dags (30 dgr)"
          varde={antalSnart}
          ton={antalSnart > 0 ? "gul" : "neutral"}
        />
        <Nyckeltal
          ikon={<CheckCircle2 className="h-4 w-4" />}
          etikett={`Genomförda ${ar}`}
          varde={iAr.length}
          ton="gron"
        />
        <Nyckeltal
          ikon={<AlertTriangle className="h-4 w-4" />}
          etikett={`Avvikelser ${ar}`}
          varde={antalAvvikelser}
          ton={antalAvvikelser > 0 ? "rod" : "neutral"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          Klicka på <span className="font-semibold text-foreground">Genomför</span> när du utfört en
          kontroll — datumet loggas, avvikelser dokumenteras och nästa deadline sätts automatiskt
          utifrån frekvensen.
        </div>
        <div className="flex rounded-md border border-border p-0.5">
          {(["attgora", "alla"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVy(v)}
              className={cn(
                "rounded px-3 py-1 text-xs font-semibold transition-colors",
                vy === v ? "bg-brand-red text-white" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {v === "attgora" ? "Att genomföra" : "Alla risker"}
            </button>
          ))}
        </div>
      </div>

      {(risker.data ?? []).length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Inga risker registrerade.{" "}
          <Link to="/intern-kontroll/riskanalys" className="text-brand-red underline">
            Skapa riskerna först
          </Link>
          .
        </div>
      ) : synligaRisker.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Inga kontroller väntar just nu — allt är genomfört. 🎉
        </div>
      ) : (
        <div className="space-y-3">
          {synligaRisker.map((r) => (
            <RiskRad
              key={r.id}
              risk={r}
              kontroller={kmMap.get(r.id) ?? []}
              utfMap={utfMap}
              niva={rikstniva(r.sannolikhet, r.konsekvens)}
              antalAtgarder={atgRakning.get(r.id) ?? 0}
              onDone={refresh}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Nyckeltal({
  ikon,
  etikett,
  varde,
  ton,
}: {
  ikon: React.ReactNode;
  etikett: string;
  varde: number;
  ton: "rod" | "gul" | "gron" | "neutral";
}) {
  const stil =
    ton === "rod"
      ? "border-red-200 bg-red-50 text-red-800"
      : ton === "gul"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : ton === "gron"
          ? "border-green-200 bg-green-50 text-green-800"
          : "border-border bg-card text-muted-foreground";
  return (
    <div className={cn("rounded-lg border p-3", stil)}>
      <div className="flex items-center gap-1.5 text-xs font-semibold">
        {ikon}
        {etikett}
      </div>
      <div className="mt-1 font-sans text-2xl font-bold text-foreground">{varde}</div>
    </div>
  );
}

function RiskRad({
  risk,
  kontroller,
  utfMap,
  niva,
  antalAtgarder,
  onDone,
}: {
  risk: Risk;
  kontroller: Kontrollmoment[];
  utfMap: Map<string, Kontrollutforande[]>;
  niva: ReturnType<typeof rikstniva>;
  antalAtgarder: number;
  onDone: () => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2 text-base">
              {niva && (
                <span
                  className="rounded px-2 py-0.5 text-xs font-bold text-white"
                  style={{ background: RISK_NIVA_FARG[niva] }}
                >
                  {(risk.sannolikhet ?? 0) * (risk.konsekvens ?? 0)}
                </span>
              )}
              <span>{risk.titel}</span>
            </CardTitle>
            {risk.riskomrade && (
              <div className="mt-1 text-xs text-muted-foreground">
                {risk.riskomrade}
                {risk.delomrade ? ` · ${risk.delomrade}` : ""}
              </div>
            )}
          </div>
          <NyKontrollmomentDialog riskId={risk.id} onDone={onDone} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {kontroller.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Inga kontrollmoment ännu.
          </div>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {kontroller.map((k) => (
              <KontrollmomentKort
                key={k.id}
                km={k}
                utforanden={utfMap.get(k.id) ?? []}
                onDone={onDone}
              />
            ))}
          </div>
        )}
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {antalAtgarder} åtgärd{antalAtgarder === 1 ? "" : "er"} kopplade
          </span>
          <Link
            to="/intern-kontroll/risk/$riskId"
            params={{ riskId: risk.id }}
            className="inline-flex items-center gap-1 text-brand-red hover:underline"
          >
            Öppna risk <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function KontrollmomentKort({
  km,
  utforanden,
  onDone,
}: {
  km: Kontrollmoment;
  utforanden: Kontrollutforande[];
  onDone: () => void;
}) {
  const [visaHistorik, setVisaHistorik] = useState(false);
  const senaste = utforanden[0] ?? null;
  const status = kmGenomforandeStatus(km, senaste?.utford_datum ?? null);

  return (
    <div
      className={cn(
        "rounded-md border bg-card p-3",
        status === "forfallen" ? "border-red-300" : "border-border",
      )}
    >
      <div className="flex items-start gap-2">
        <span
          className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", STATUS_PRICK[status])}
          title={KM_GENOMFORANDE_LABEL[status]}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{km.namn}</div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                {[
                  KM_GENOMFORANDE_LABEL[status],
                  FREKVENS_LABEL[km.frekvens],
                  km.nasta_deadline ? `senast ${km.nasta_deadline}` : null,
                  senaste ? `genomförd ${senaste.utford_datum}` : "aldrig genomförd",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Link
                to="/intern-kontroll/kontroll/$kmId"
                params={{ kmId: km.id }}
                search={{}}
                className="inline-flex items-center gap-1 rounded-md bg-brand-red px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Genomför
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link
                      to="/intern-kontroll/kontroll/$kmId"
                      params={{ kmId: km.id }}
                      search={{}}
                    >
                      Öppna kontrollkort
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      to="/intern-kontroll/kontroll/$kmId"
                      params={{ kmId: km.id }}
                      search={{ redigera: true }}
                    >
                      <Settings2 className="mr-1.5 h-3.5 w-3.5" /> Redigera kontrollen
                    </Link>
                  </DropdownMenuItem>
                  {utforanden.length > 0 && (
                    <DropdownMenuItem onSelect={() => setVisaHistorik((v) => !v)}>
                      <History className="mr-1.5 h-3.5 w-3.5" /> {utforanden.length} tidigare
                      utföranden
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {km.beskrivning && (
            <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{rikTextTillPlain(km.beskrivning)}</div>
          )}
          {senaste?.avvikelse && (
            <div className="mt-1 text-xs font-semibold text-red-700">
              Senaste utförandet hade en avvikelse
            </div>
          )}
        </div>
      </div>


      {visaHistorik && (
        <ul className="mt-2 space-y-1.5 border-t border-border pt-2">
          {utforanden.map((u) => (
            <li key={u.id} className="text-xs">
              <span className="font-semibold">{u.utford_datum}</span>
              {u.avvikelse && <span className="ml-1 font-semibold text-red-700">Avvikelse</span>}
              {u.kommentar && <span className="text-muted-foreground"> · {u.kommentar}</span>}
              {u.avvikelsebeskrivning && (
                <div className="text-muted-foreground">↳ {u.avvikelsebeskrivning}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NyKontrollmomentDialog({ riskId, onDone }: { riskId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [namn, setNamn] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [frekvens, setFrekvens] = useState<KontrollmomentFrekvens>("lopande");
  const [status, setStatus] = useState<KontrollmomentStatus>("aktiv");
  const [deadline, setDeadline] = useState("");
  const [sparar, setSparar] = useState(false);

  const save = async () => {
    if (!namn.trim()) return toast.error("Namn krävs");
    setSparar(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.from("kontrollmoment").insert({
        risk_id: riskId,
        namn: namn.trim(),
        beskrivning: beskrivning.trim() || null,
        frekvens,
        status,
        nasta_deadline: deadline || null,
        skapad_av: userData.user?.id ?? null,
      });
      if (error) throw error;
      toast.success("Kontrollmoment tillagt");
      setOpen(false);
      setNamn("");
      setBeskrivning("");
      setFrekvens("lopande");
      setStatus("aktiv");
      setDeadline("");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Plus className="mr-1 h-3.5 w-3.5" /> Kontrollmoment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nytt kontrollmoment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Namn *</Label>
            <Input
              value={namn}
              onChange={(e) => setNamn(e.target.value)}
              placeholder="t.ex. Månatlig avstämning av leverantörsavtal"
            />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText
              rows={3}
              value={beskrivning}
              onChange={(e) => setBeskrivning(e.target.value)}
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Frekvens</Label>
              <Select
                value={frekvens}
                onValueChange={(v) => setFrekvens(v as KontrollmomentFrekvens)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FREKVENS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      <span className="flex flex-col items-start">
                        <span>{l}</span>
                        <span className="text-xs text-muted-foreground">
                          {FREKVENS_BESKRIVNING[v as KontrollmomentFrekvens]}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as KontrollmomentStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(KM_STATUS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Nästa deadline (valfritt)</Label>
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={save} disabled={sparar}>
            Spara
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
