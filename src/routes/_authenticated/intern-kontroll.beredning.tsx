import { sparaFil } from "@/lib/spara-fil";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { useValtAr } from "@/lib/verksamhetsar";
import {
  hanteraIkpForslag,
  IKP_STATUS_KORT,
  IKP_STATUS_LABEL,
  riskvarde,
  rikstniva,
  IKP_ARBETSLISTOR,
  type IkpStatus,
  type Risk,
} from "@/lib/internkontroll";
import { valideraIkpBeslut, type IkpBeslutskalla } from "@/lib/ikp-beredning";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { rikTextTillPlain } from "@/lib/rik-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ChevronDown, Gavel, Inbox, Search, Download, ClipboardCheck } from "lucide-react";
import { InternkontrollRiskunderlag } from "@/components/internkontroll-riskunderlag";
import { avvikerFranAi, behoverAvstamning } from "@/lib/riskbedomning";

export const Route = createFileRoute("/_authenticated/intern-kontroll/beredning")({
  head: () => ({
    meta: [
      { title: "Granska risker – Rodret" },
      { name: "description", content: "Internkontrollansvarig granskar risker, fattar egna beslut eller förbereder ledningsgruppens beslut." },
      { property: "og:title", content: "Granska risker – Rodret" },
      { property: "og:description", content: "Granska risker och dokumentera beslut av internkontrollansvarig eller ledningsgruppen." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BeredningPage,
});

type Rad = Risk & { enhet: string; ar: number };

const FLIKAR = IKP_ARBETSLISTOR;
const ARBETSLISTA_KLAR: IkpStatus[] = ["i_planen", "pa_enheten"];
const avstam = (r: Risk) => !ARBETSLISTA_KLAR.includes(r.ikp_status) && behoverAvstamning(r.sannolikhet, r.konsekvens, r.ai_sannolikhet ?? null, r.ai_konsekvens ?? null);

function BeredningPage() {
  const perm = usePermissions();
  const { scopedEnhetIds } = useScope();
  const enhetsKey = [...scopedEnhetIds].sort().join(",");
  const [ar] = useValtAr();
  const [flik, setFlik] = useState("nya");
  const [sok, setSok] = useState("");
  const [oppenRiskId, setOppenRiskId] = useState<string | null>(null);

  const data = useQuery({
    queryKey: ["ik-beredning", ar, enhetsKey],
    enabled: perm.arIkAnsvarig,
    queryFn: async () => {
      const { data: planer, error: pe } = await supabase
        .from("internkontrollplan")
        .select("id, ar, enhet_id")
        .eq("ar", ar);
      if (pe) throw pe;
      const planIds = (planer ?? []).filter((p) => scopedEnhetIds.has(p.enhet_id)).map((p) => p.id);
      if (!planIds.length) return { rader: [] as Rad[], namn: new Map<string, string>() };
      const [{ data: risker, error: re }, { data: enheter }, { data: profiler }] = await Promise.all([
        supabase.from("risk").select("*").in("plan_id", planIds).order("created_at", { ascending: false }),
        supabase.from("organisationsenhet").select("id, namn"),
        supabase.from("profiles").select("id, namn, epost"),
      ]);
      if (re) throw re;
      const enhetNamn = new Map((enheter ?? []).map((e) => [e.id, e.namn as string]));
      const planMap = new Map((planer ?? []).map((p) => [p.id, p]));
      const namn = new Map((profiler ?? []).map((p) => [p.id, (p.namn || p.epost || "Okänd") as string]));
      const rader = ((risker ?? []) as Risk[]).map((r) => {
        const p = planMap.get(r.plan_id);
        return { ...r, ar: p?.ar ?? ar, enhet: enhetNamn.get(p?.enhet_id ?? "") ?? "—" };
      });
      return { rader, namn };
    },
  });

  const antal = useMemo(() => {
    const m: Record<string, number> = {};
    for (const f of FLIKAR) m[f.key] = (data.data?.rader ?? []).filter((r) => f.statusar.includes(r.ikp_status)).length;
    m["avstam"] = (data.data?.rader ?? []).filter(avstam).length;
    return m;
  }, [data.data]);

  const lista = useMemo(() => {
    const f = FLIKAR.find((x) => x.key === flik);
    if (!f && flik !== "avstam") return [];
    const q = sok.trim().toLowerCase();
    return (data.data?.rader ?? [])
      .filter((r) => (f ? f.statusar.includes(r.ikp_status) : avstam(r)))
      .filter((r) => !q || `${r.titel} ${r.enhet} ${r.riskomrade ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => (riskvarde(b.sannolikhet, b.konsekvens) ?? 0) - (riskvarde(a.sannolikhet, a.konsekvens) ?? 0));
  }, [data.data, flik, sok]);

  if (!perm.arIkAnsvarig) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Den här sidan är till för internkontrollansvarig.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-brand-red/25 bg-card p-5">
        <div className="flex items-start gap-3">
          <Gavel className="mt-0.5 h-5 w-5 text-brand-red" />
          <div className="font-serif text-sm leading-relaxed text-muted-foreground">
            Internkontrollplan {ar}. Beslut kan fattas av internkontrollansvarig eller ledningsgruppen.
            Enheten får en notis när beslutet registreras.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FLIKAR.map((f) => (
          <Button
            key={f.key}
            variant="outline"
            onClick={() => setFlik(f.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
              flik === f.key ? "border-brand-red bg-brand-red text-primary-foreground" : "border-border bg-card hover:bg-muted",
            )}
          >
            {f.label} <span className="ml-1 opacity-80">{antal[f.key] ?? 0}</span>
          </Button>
        ))}
        <Button
          variant="outline"
          onClick={() => setFlik("avstam")}
          className={cn("rounded-full border px-3 py-1.5 text-sm font-semibold", flik === "avstam" ? "border-org-yellow bg-org-yellow text-foreground" : "border-org-yellow/60 bg-card hover:bg-muted")}
        >
          Stäm av bedömning <span className="ml-1 opacity-80">{antal["avstam"] ?? 0}</span>
        </Button>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Sök risk eller enhet" className="pl-8" />
        </div>
      </div>

      {flik === "ledning" && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h2 className="font-semibold">Förslag till internkontrollplan {ar} – ej beslutat</h2>
          <Button variant="outline" disabled={!lista.length} onClick={() => {
            const cell = (v: unknown) => {
              const text = String(v ?? "");
              return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
            };
            const rows = [["Förslag till internkontrollplan " + ar + " – EJ BESLUTAT"],
              ["Risk", "Enhet", "Riskområde", "Sannolikhet", "Konsekvens", "Riskvärde", "Beskrivning", "Orsak", "Konsekvensbeskrivning", "Riskägare", "Motivering", "Planerat möte"],
              ...lista.map(r => [r.titel,r.enhet,r.riskomrade,r.sannolikhet,r.konsekvens,riskvarde(r.sannolikhet,r.konsekvens),rikTextTillPlain(r.beskrivning ?? ""),rikTextTillPlain(r.orsak ?? ""),rikTextTillPlain(r.konsekvens_beskrivning ?? ""),data.data?.namn.get(r.agare ?? "") ?? "",r.ikp_kommentar,r.ikp_ledning_datum])];
            void sparaFil(new Blob(["\ufeff" + rows.map(row => row.map(cell).join(";")).join("\r\n")], {type:"text/csv;charset=utf-8"}), `Beslutsunderlag-internkontroll-${ar}.csv`);
          }}><Download className="mr-2 h-4 w-4" />Hämta mötesunderlag</Button>
        </div>
      )}
      {flik === "avstam" && (
        <p className="rounded-lg border border-org-yellow/60 bg-org-yellow/10 p-4 text-sm">
          Risker under gränsen för planen där riskvärdet ligger nära gränsen eller där Rodrets andra bedömning är tydligt högre. Läs chefens motivering och lyft risken om du bedömer den annorlunda.
        </p>
      )}
      {data.isError ? <div role="alert" className="text-sm text-destructive">Riskerna kunde inte hämtas. <Button variant="outline" size="sm" onClick={() => void data.refetch()}>Försök igen</Button></div> : data.isLoading ? (
        <div className="text-sm text-muted-foreground">Hämtar risker…</div>
      ) : lista.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <Inbox className="h-6 w-6" />
          Inga risker här just nu.
        </div>
      ) : (
        <div className="space-y-3">
          {lista.map((r) => (
            <RiskKort key={r.id} r={r} namn={data.data?.namn ?? new Map<string, string>()} oppen={oppenRiskId === r.id} onToggle={() => setOppenRiskId(oppenRiskId === r.id ? null : r.id)} onKlart={() => {
              const index = lista.findIndex(x => x.id === r.id);
              setOppenRiskId(lista[index + 1]?.id ?? lista.find(x => x.id !== r.id)?.id ?? null);
            }} />
          ))}
        </div>
      )}
    </div>
  );
}

function RiskKort({ r, namn, oppen, onToggle, onKlart }: { r: Rad; namn: Map<string, string>; oppen: boolean; onToggle: () => void; onKlart: () => void }) {
  const qc = useQueryClient();
  const [kommentar, setKommentar] = useState(r.ikp_kommentar ?? "");
  const [datum, setDatum] = useState(r.ikp_ledning_datum ?? "");
  const [sparar, setSparar] = useState(false);
  const [beslut, setBeslut] = useState<IkpBeslutskalla | "forslag" | null>(null);
  const [utfall, setUtfall] = useState<"i_planen" | "pa_enheten">("i_planen");
  const [beslutsdatum, setBeslutsdatum] = useState("");
  const idag = new Date().toLocaleDateString("sv-SE", {timeZone: "Europe/Stockholm"});
  const v = riskvarde(r.sannolikhet, r.konsekvens);
  const niva = rikstniva(r.sannolikhet, r.konsekvens);

  async function flytta(status: Exclude<IkpStatus, "ej_foreslagen">) {
    setSparar(true);
    try {
      const beslutskalla = beslut === "forslag" ? null : beslut;
      // Existing endpoint requires a review transition before management proposals.
      // Keep it internal to the explicit proposal confirmation, not a separate UI step.
      if (status === "till_ledning" && (r.ikp_status === "foreslagen" || r.ikp_status === "ej_foreslagen")) {
        await hanteraIkpForslag({ riskId: r.id, status: "under_beredning", kommentar, ledningDatum: datum || null, beslutskalla: null, beslutsdatum: null });
      }
      await hanteraIkpForslag({ riskId: r.id, status, kommentar, ledningDatum: datum || null, beslutskalla, beslutsdatum: beslutskalla ? beslutsdatum : null });
      setBeslut(null);
      toast.success(`Risken: ${IKP_STATUS_KORT[status]}`);
      qc.invalidateQueries({ queryKey: ["ik-beredning"] });
      qc.invalidateQueries({ queryKey: ["ik-risker"] });
      qc.invalidateQueries({ queryKey: ["ik-risk", r.id] });
      onKlart();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  }

  const s = r.ikp_status;
  return (
    <div className={cn("overflow-hidden rounded-lg border bg-card", oppen ? "border-brand-red/40" : "border-border")}>
      <Button variant="ghost" aria-expanded={oppen} aria-controls={`riskunderlag-${r.id}`} onClick={onToggle} className={cn("flex h-auto w-full flex-wrap items-start justify-start gap-3 whitespace-normal rounded-none p-4 text-left sm:p-5", oppen && "bg-muted/30")}>
        <span
          className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-sm font-bold", niva === "lag" ? "bg-brand-green text-primary-foreground" : niva === "medium" ? "bg-org-yellow text-foreground" : niva === "hog" ? "bg-brand-red text-primary-foreground" : niva === "kritisk" ? "bg-brand-burgundy text-primary-foreground" : "bg-muted text-muted-foreground")}
        >
          {v ?? "—"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="break-words font-sans text-base font-bold">{r.titel}</div>
          {r.fran_risk_id && <span className="mt-1 inline-block rounded-full bg-org-yellow/30 px-2 py-0.5 text-xs font-semibold">Från förra årets plan</span>}
          <div className="text-xs text-muted-foreground">
            {r.enhet}
            {r.riskomrade ? ` · ${r.riskomrade}` : ""}
            {r.ikp_foreslagen_av ? ` · Registrerad av ${namn.get(r.ikp_foreslagen_av) ?? "okänd"}` : ""}
            {r.agare ? ` · Riskägare ${namn.get(r.agare) ?? "okänd"}` : ""}
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
          {s === "under_beredning" ? "Väntar på bedömning" : IKP_STATUS_LABEL[s]}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 self-center transition-transform", oppen && "rotate-180")} />
      </Button>

      <div id={`riskunderlag-${r.id}`} hidden={!oppen}>
      {oppen && <div className="border-t border-border"><InternkontrollRiskunderlag r={r} namn={namn} /></div>}
      {oppen && (r.bedomning_motivering || r.ai_sannolikhet) && (
        <div className="space-y-2 border-t border-border p-5 text-sm sm:p-6">
          <h3 className="font-bold">Bedömningen av risken</h3>
          <p>Enhetens betyg: sannolikhet {r.sannolikhet ?? "–"} × konsekvens {r.konsekvens ?? "–"} = {v ?? "–"}</p>
          {r.bedomning_motivering && <p className="text-muted-foreground"><span className="font-medium text-foreground">Enhetens motivering:</span> {r.bedomning_motivering}</p>}
          {r.ai_sannolikhet && r.ai_konsekvens && (
            <p className={cn("rounded-md p-2", avvikerFranAi(r.sannolikhet, r.konsekvens, r.ai_sannolikhet ?? null, r.ai_konsekvens ?? null) ? "bg-org-yellow/15" : "bg-muted/50")}>
              <span className="font-medium">Rodrets andra bedömning:</span> {r.ai_sannolikhet} × {r.ai_konsekvens} = {r.ai_sannolikhet * r.ai_konsekvens}. {r.ai_bedomning_motivering}
            </p>
          )}
        </div>
      )}
      <div className="grid gap-4 border-t border-border bg-muted/50 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
        <h3 className="flex items-center gap-2 text-base font-bold md:col-span-2"><ClipboardCheck className="h-5 w-5 text-brand-red" />Bedömning och beslut</h3>
        <div className="space-y-2">
          <Label htmlFor={`bedomning-${r.id}`} className="text-sm">Motivering (syns för enheten)</Label>
          <Textarea id={`bedomning-${r.id}`} rows={3} value={kommentar} onChange={(e) => setKommentar(e.target.value)} className="bg-card" />
        </div>
        {s === "till_ledning" && <div className="space-y-1.5">
          <Label className="text-xs">Planerat mötesdatum</Label>
          <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="bg-background md:w-44" />
        </div>}
        <div className="flex flex-wrap items-center gap-3 md:col-span-2 [&>button]:min-h-11 [&>button]:whitespace-normal [&>button]:text-left">
          {(s === "foreslagen" || s === "ej_foreslagen" || s === "under_beredning") && (
            <Button size="sm" variant="outline" disabled={sparar} onClick={() => setBeslut("forslag")}>Lyft till ledningsgruppen…</Button>
          )}
          {s !== "i_planen" && s !== "pa_enheten" && (
            <>
            <Button size="sm" disabled={sparar} onClick={() => { setUtfall("i_planen"); setBeslutsdatum(""); setBeslut("internkontrollansvarig"); }}>Ta med i internkontrollplanen…</Button>
            <Button size="sm" variant="outline" disabled={sparar} onClick={() => { setUtfall("pa_enheten"); setBeslutsdatum(""); setBeslut("internkontrollansvarig"); }}>Följ upp på enhetsnivå…</Button>
            </>
          )}
          {s === "till_ledning" && (
            <Button size="sm" variant="outline" disabled={sparar} onClick={() => { setUtfall("i_planen"); setBeslutsdatum(""); setBeslut("ledningsgruppen"); }}>Registrera ledningsgruppens beslut…</Button>
          )}
          {(s === "i_planen" || s === "pa_enheten") && (
            <Button size="sm" variant="ghost" disabled={sparar} onClick={() => flytta("under_beredning")}>Öppna för ny bedömning</Button>
          )}
        </div>
        {r.ikp_beslutad_at && (
          <div className="text-xs text-muted-foreground md:col-span-2">
            {r.ikp_beslutskalla ? `Beslut av ${r.ikp_beslutskalla === "ledningsgruppen" ? "ledningsgruppen" : "internkontrollansvarig"} ${r.ikp_beslutsdatum ?? ""}. ` : "Tidigare beslut – beslutsfattare ej angiven. "}
            Registrerat {new Date(r.ikp_beslutad_at).toLocaleDateString("sv-SE")}
            {r.ikp_beslutad_av ? ` av ${namn.get(r.ikp_beslutad_av) ?? "okänd"}` : ""}
          </div>
        )}
      </div>
      </div>
      <Dialog open={beslut !== null} onOpenChange={open => { if (!open && !sparar) setBeslut(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{beslut === "forslag" ? "Lyft till ledningsgruppen" : beslut === "ledningsgruppen" ? "Registrera ledningsgruppens beslut" : "Beslut av internkontrollansvarig"}</DialogTitle>
            <DialogDescription>{r.titel}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {beslut !== "forslag" && <><div className="space-y-1.5"><Label>Beslut</Label>
              <Select value={utfall} onValueChange={v => { if (v === "i_planen" || v === "pa_enheten") setUtfall(v); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="i_planen">Ta med i internkontrollplanen</SelectItem><SelectItem value="pa_enheten">Hanteras på enheten – inte med i planen</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor={`beslutsdatum-${r.id}`}>Beslutsdatum *</Label><Input id={`beslutsdatum-${r.id}`} type="date" max={idag} value={beslutsdatum} onChange={e => setBeslutsdatum(e.target.value)} /></div></>}
            {beslut === "forslag" && <><p className="text-sm text-muted-foreground">Förslag till ledningsgruppen – inget beslut fattas nu.</p><div className="space-y-1.5"><Label>Planerat mötesdatum</Label><Input type="date" value={datum} onChange={e => setDatum(e.target.value)} /></div></>}
            <div className="space-y-1.5"><Label htmlFor={`motiv-${r.id}`}>{beslut === "forslag" ? "Motivering till förslaget *" : "Beslutsmotivering *"}</Label><Textarea id={`motiv-${r.id}`} value={kommentar} onChange={e => setKommentar(e.target.value)} rows={3} /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={sparar} onClick={() => setBeslut(null)}>Avbryt</Button>
            <Button disabled={sparar || (beslut !== "forslag" && !beslutsdatum) || !kommentar.trim()} onClick={() => {
              if (!beslut) return;
              if (beslut === "forslag") { void flytta("till_ledning"); return; }
              const fel = valideraIkpBeslut(s, beslut, beslutsdatum, kommentar, idag);
              if (fel) { toast.error(fel); return; }
              void flytta(utfall);
            }}>{sparar ? "Registrerar…" : beslut === "forslag" ? "Bekräfta förslag" : "Bekräfta och registrera beslut"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
