import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useScope } from "@/lib/scope-context";
import { usePermissions } from "@/hooks/use-permissions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KpiVarden } from "@/components/administration/hallbarhet/kpi-varden";
import type { HallbarhetsOmrade } from "@/lib/hallbarhet";
import { kpiMetaQuery, kpiVardenQuery, serie as byggSerie, type KpiMeta } from "@/lib/hallbarhet-varden";
import { KpiKort, kortTyp } from "./kpi-kort";
import { Forklaring } from "./forklaring";
import type { KpiVarde } from "@/lib/hallbarhet-varden";
import { KpiDetalj, type UtvMal } from "./kpi-detalj";
import { AktiviteterOmrade } from "./aktiviteter-omrade";

type Mal = { id: string; titel: string; enhet_id: string; hallbarhetsomrade_id: string | null; hallbarhetsomrade2_id: string | null; organisationsenhet: { namn: string } | null };

export function Utveckling({ omraden, mal, ar }: { omraden: HallbarhetsOmrade[]; mal: Mal[]; ar: number }) {
  const { scope, scopedEnhetIds, scopeLabel, orgs } = useScope();
  const { arHallbarhetsansvarig } = usePermissions();
  const [valt, setValt] = useState<string | null>(null);
  const [laggTill, setLaggTill] = useState<KpiMeta | null>(null);
  const [oppnaStod, setOppnaStod] = useState<Set<string>>(new Set());
  const [oppnaSekt, setOppnaSekt] = useState<Set<string>>(new Set());
  const meta = useQuery(kpiMetaQuery);
  const varden = useQuery(kpiVardenQuery);
  const malIds = mal.map((m) => m.id);
  const kopplingar = useQuery({
    queryKey: ["matt-hallbarhets-kpi", malIds],
    enabled: malIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("matt").select("mal_id, hallbarhets_kpi_id").in("mal_id", malIds).not("hallbarhets_kpi_id", "is", null);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { egnaEnhetIds } = usePermissions();
  const egnaEnheter = new Set(egnaEnhetIds);
  const aktiviteter = useQuery({
    queryKey: ["hallbarhet-aktiviteter", malIds],
    enabled: malIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("aktivitet").select("id, titel, status, mal_id").in("mal_id", malIds);
      if (error) throw error;
      return data ?? [];
    },
  });
  const profiler = useQuery({
    queryKey: ["omradesprofil-namn"],
    queryFn: async () => {
      const { data, error } = await supabase.from("enhet_omradesprofil").select("enhet_id, organisationsenhet(namn)");
      if (error) throw error;
      return (data ?? []).map((p) => ({ enhet_id: p.enhet_id, namn: (p.organisationsenhet as { namn: string } | null)?.namn ?? "" }))
        .sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
    },
  });

  if (varden.isLoading || meta.isLoading) return <p className="text-sm text-muted-foreground">Hämtar värden…</p>;

  const alla = varden.data ?? [];
  const kpier = meta.data ?? [];
  const enhetId = scope.mode === "enhet" ? scope.enhetId : null;
  const enhetNiva = enhetId ? orgs.find((o) => o.id === enhetId)?.niva ?? 1 : 1;
  const lokal = !!enhetId && enhetNiva >= 4;
  const iScope = mal.filter((m) => scopedEnhetIds.has(m.enhet_id));
  const sorterade = [...omraden].sort((a, b) => (a.spar === b.spar ? a.sortering - b.sortering : a.spar === "klimat" ? -1 : 1));
  const malFor = (id: string) => iScope.filter((m) => m.hallbarhetsomrade_id === id || m.hallbarhetsomrade2_id === id);
  const iScopeIds = new Set(iScope.map((m) => m.id));
  const matandeIds = (kpiId: string) => new Set((kopplingar.data ?? []).filter((k) => k.hallbarhets_kpi_id === kpiId && iScopeIds.has(k.mal_id)).map((k) => k.mal_id));

  // Scope styr vilket värde som visas: enhetens eget eller närmaste förälders, annars hela Organisationen.
  const cache = new Map<string, { serie: KpiVarde[]; helaObo: boolean }>();
  const vardeFor = (k: KpiMeta) => {
    const c = cache.get(k.id); if (c) return c;
    let res = { serie: [] as KpiVarde[], helaObo: false };
    if (lokal) {
      let id: string | null = enhetId;
      while (id && !res.serie.length) {
        const s = byggSerie(alla, k.id, "forvaltningsomrade", id);
        res.serie = s.length ? s : byggSerie(alla, k.id, "enhet", id);
        id = orgs.find((o) => o.id === id)?.parent_id ?? null;
      }
    }
    if (!res.serie.length) res = { serie: byggSerie(alla, k.id, "bolag", null), helaObo: lokal };
    cache.set(k.id, res);
    return res;
  };
  const serieFor = (k: KpiMeta) => vardeFor(k).serie;
  const tillUtv = (m: Mal): UtvMal => ({ id: m.id, titel: m.titel, enhetNamn: m.organisationsenhet?.namn ?? "Okänd enhet", ar });

  const nivOrd = (k: KpiMeta) => (k.niva === "ledning" ? 0 : 1);
  const synliga = kpier.filter((k) => k.niva !== "stod").sort((a, b) => nivOrd(a) - nivOrd(b) || a.sortering - b.sortering);
  const mats = synliga.filter((k) => serieFor(k).length > 0).length;
  const garAtt = synliga.filter((k) => !serieFor(k).length && k.mognad !== "maste_byggas").length;
  const saknas = synliga.length - mats - garAtt;
  const medKoppling = iScope.filter((m) => m.hallbarhetsomrade_id || m.hallbarhetsomrade2_id).length;

  const valtKpi = kpier.find((k) => k.id === valt) ?? null;
  const valtOmrade = valtKpi ? omraden.find((o) => o.id === valtKpi.omrade_id) ?? null : null;
  const valdaMatande = valtKpi ? matandeIds(valtKpi.id) : new Set<string>();
  const omrMal = valtOmrade ? malFor(valtOmrade.id) : [];

  const kort = (k: KpiMeta, o: HallbarhetsOmrade) => (
    <KpiKort key={k.id} kpi={k} serie={serieFor(k)} helaObo={vardeFor(k).helaObo} antalMatande={matandeIds(k.id).size} antalIOmradet={malFor(o.id).length}
      kanLaggaTill={arHallbarhetsansvarig} onKlick={() => setValt(k.id)} onLaggTill={() => setLaggTill(k)} />
  );

  const vaxla = (set: typeof setOppnaStod, id: string) => set((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const rutnat = "grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="space-y-6">
      <Forklaring />
      <p className="rounded-lg bg-card px-4 py-3 font-sans text-sm text-foreground/80 shadow-sm ring-1 ring-border">
        {enhetId ? `Visar ${scopeLabel}.` : "Visar hela Organisationen."}{" "}
        <strong className="text-foreground">{mats}</strong> mått mäts, <strong className="text-foreground">{garAtt}</strong> går att få fram
        och <strong className="text-foreground">{saknas}</strong> saknas. <strong className="text-foreground">{medKoppling}</strong> mål har hållbarhetskoppling {ar}.
      </p>

      <div className="space-y-10">
      {(["klimat", "social"] as const).map((spar) => (
      <div key={spar} className={"overflow-hidden rounded-2xl border-2 " + (spar === "klimat" ? "border-status-green/40 bg-status-green/[0.04]" : "border-brand-teal/40 bg-brand-teal/[0.04]")}>
        <div className={"flex items-center justify-between gap-3 px-6 py-4 " + (spar === "klimat" ? "bg-status-green/10" : "bg-brand-teal/10")}>
          <h2 className={"font-sans text-2xl font-bold " + (spar === "klimat" ? "text-status-green" : "text-brand-teal")}>{spar === "klimat" ? "Klimat" : "Social hållbarhet"}</h2>
          <span className="font-sans text-sm font-medium text-foreground/70">
            {sorterade.filter((o) => o.spar === spar).length} områden
          </span>
        </div>
        <div className="space-y-6 p-4 sm:p-6">
      {sorterade.filter((o) => o.spar === spar).map((o) => {
        const egna = synliga.filter((k) => k.omrade_id === o.id);
        const stod = kpier.filter((k) => k.omrade_id === o.id && k.niva === "stod");
        const antalMats = egna.filter((k) => serieFor(k).length > 0).length;
        const tunn = [...egna, ...stod].every((k) => kortTyp(k, serieFor(k).length > 0) === "c") && malFor(o.id).length === 0;
        const hopfalld = tunn && !oppnaSekt.has(o.id);
        const oppen = oppnaStod.has(o.id);
        const farg = o.spar === "klimat" ? "bg-status-green" : "bg-brand-teal";
        return (
          <section key={o.id} className="space-y-4 rounded-xl border border-border bg-background/70 p-4 sm:p-5">
            <button type="button" disabled={!tunn} onClick={() => vaxla(setOppnaSekt, o.id)}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-3 text-left disabled:cursor-default">
              <span className="flex min-w-0 items-center gap-3">
                <span className={"h-7 w-1.5 shrink-0 rounded-full " + farg} />
                <span className="truncate font-sans text-xl font-bold text-foreground">{o.namn}</span>
                {tunn && <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (hopfalld ? "-rotate-90" : "")} />}
              </span>
              <span className="shrink-0 rounded-full bg-card px-3 py-1 font-sans text-xs font-semibold text-foreground shadow-sm ring-1 ring-border">
                {antalMats} av {egna.length} mått mäts
              </span>
            </button>
            {hopfalld ? (
              <p className="pl-4 font-sans text-sm text-foreground/70">Inget mäts här ännu och inga mål arbetar mot området. Klicka för att se måtten.</p>
            ) : (
              <>
                {egna.length === 0 ? <p className="text-sm text-muted-foreground">Inga mått i området.</p>
                  : <div className={rutnat}>{egna.map((k) => kort(k, o))}</div>}
                {stod.length > 0 && (
                  <>
                    <button type="button" onClick={() => vaxla(setOppnaStod, o.id)}
                      className="flex items-center gap-1 font-sans text-xs font-semibold text-muted-foreground hover:text-foreground">
                      <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (oppen ? "" : "-rotate-90")} />
                      {oppen ? "Dölj fördjupningsmått" : "Visa fördjupningsmått"}
                    </button>
                    {oppen && <div className={rutnat}>{stod.map((k) => kort(k, o))}</div>}
                  </>
                )}
              </>
            )}
            <AktiviteterOmrade egnaEnheter={egnaEnheter}
              aktiviteter={malFor(o.id).flatMap((m) => (aktiviteter.data ?? []).filter((a) => a.mal_id === m.id)
                .map((a) => ({ ...a, enhetId: m.enhet_id, enhetNamn: m.organisationsenhet?.namn ?? "Okänd enhet" })))} />
          </section>
        );
      })}
        </div>
      </div>
      ))}

      </div>

      <KpiDetalj kpi={valtKpi} omrade={valtOmrade} serie={valtKpi ? serieFor(valtKpi) : []}
        bolagSerie={valtKpi && lokal && !vardeFor(valtKpi).helaObo ? byggSerie(alla, valtKpi.id, "bolag", null) : []}
        varden={alla} profiler={profiler.data ?? []}
        matande={iScope.filter((m) => valdaMatande.has(m.id)).map(tillUtv)}
        ovriga={omrMal.filter((m) => !valdaMatande.has(m.id)).map(tillUtv)}
        onStang={() => setValt(null)} />

      <Dialog open={!!laggTill} onOpenChange={(o) => !o && setLaggTill(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{laggTill?.text}</DialogTitle></DialogHeader>
          {laggTill && <KpiVarden kpiId={laggTill.id} enhet={laggTill.enhet_for_varde} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
