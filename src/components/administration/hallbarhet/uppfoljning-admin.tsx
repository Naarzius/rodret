import { useState } from "react";
import { tolkaTal, giltigtTal, europeisktTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hallbarhetQuery } from "@/lib/hallbarhet";

/** Testsidan Hållbarhetsuppföljning: målmått, typ, delmål och datakällor. Rör inte dagens formulär. */
type KpiRad = {
  id: string; omrade_id: string; text: string; ar_malmatt: boolean; matt_typ: string | null;
  mal_2045: number | null; delmal_2030: number | null; delmal_2035: number | null; datakalla_id: string | null;
};
type Kalla = {
  id: string; namn: string; period_i_datan: string | null; senast_uppdaterad: string | null;
  nasta_uppdatering: string | null; intervall: string | null; uppdateras_hur: string | null; sortering: number;
};

const kpiQ = {
  queryKey: ["uppf-kpi-admin"],
  queryFn: async () => {
    const { data, error } = await supabase.from("hallbarhets_kpi")
      .select("id, omrade_id, text, ar_malmatt, matt_typ, mal_2045, delmal_2030, delmal_2035, datakalla_id").order("sortering");
    if (error) throw error;
    return (data ?? []) as KpiRad[];
  },
};
export const datakallorQuery = {
  queryKey: ["hallbarhets-datakallor"],
  queryFn: async () => {
    const { data, error } = await supabase.from("hallbarhets_datakalla").select("*").order("sortering");
    if (error) throw error;
    return (data ?? []) as Kalla[];
  },
};


export function UppfoljningAdmin() {
  const omr = useQuery(hallbarhetQuery);
  const kpi = useQuery(kpiQ);
  const kallor = useQuery(datakallorQuery);
  const qc = useQueryClient();

  const sparaKpi = async (id: string, f: Partial<KpiRad>) => {
    if (f.ar_malmatt) {
      const rad = kpi.data?.find((k) => k.id === id);
      if (!rad) return;
      await supabase.from("hallbarhets_kpi").update({ ar_malmatt: false }).eq("omrade_id", rad.omrade_id).neq("id", id);
    }
    const { error } = await supabase.from("hallbarhets_kpi").update(f).eq("id", id);
    if (error) return void toast.error("Det gick inte att spara.");
    qc.invalidateQueries({ queryKey: kpiQ.queryKey });
  };

  if (!omr.data || !kpi.data || !kallor.data) return <p className="text-sm text-muted-foreground">Laddar…</p>;
  return (
    <div className="space-y-8">
      <Datakallor kallor={kallor.data} />
      <section className="space-y-4">
        <h3 className="font-sans text-sm font-bold">Mått: målmått, typ och delmål</h3>
        {omr.data.map((o) => (
          <div key={o.id} className="rounded-lg border border-border">
            <p className="border-b border-border bg-muted/30 px-3 py-2 font-sans text-sm font-semibold">{o.namn}</p>
            <div className="divide-y divide-border/60">
              {kpi.data.filter((k) => k.omrade_id === o.id).map((k) => (
                <KpiFalt key={k.id + String(k.ar_malmatt)} k={k} kallor={kallor.data} onSpara={(f) => sparaKpi(k.id, f)} />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function KpiFalt({ k, kallor, onSpara }: { k: KpiRad; kallor: Kalla[]; onSpara: (f: Partial<KpiRad>) => void }) {
  const [v, setV] = useState({ mal_2045: europeisktTal(k.mal_2045), delmal_2030: europeisktTal(k.delmal_2030), delmal_2035: europeisktTal(k.delmal_2035) });
  const blur = (n: keyof typeof v, text: string) => {
    if (!giltigtTal(text)) return toast.info("Kontrollera målvärdet", { description: TALHJALP, duration: 10000 });
    const t = tolkaTal(text); if (t !== k[n]) onSpara({ [n]: t });
  };
  const sel = "h-8 rounded-md border border-input bg-background px-2 text-xs";
  return (
    <div className="grid gap-2 px-3 py-2 text-sm md:grid-cols-[1fr_auto_auto_auto_auto_auto_auto] md:items-center">
      <span>{k.text}</span>
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" checked={k.ar_malmatt} onChange={(e) => onSpara({ ar_malmatt: e.target.checked })} /> Målmått
      </label>
      <select className={sel} value={k.matt_typ ?? ""} onChange={(e) => onSpara({ matt_typ: e.target.value || null })}>
        <option value="">Typ…</option><option value="sager">Säger</option><option value="gor">Gör</option><option value="levererar">Levererar</option>
      </select>
      {(["delmal_2030", "delmal_2035", "mal_2045"] as const).map((n) => (
        <TalInput key={n} className="h-8 w-24 text-xs" placeholder={n === "mal_2045" ? "Mål 2045" : `Delmål ${n.slice(-4)}`}
          value={v[n]} onChange={(e) => setV({ ...v, [n]: e.target.value })} onBlur={(e) => blur(n, e.target.value)} />
      ))}
      <select className={sel} value={k.datakalla_id ?? ""} onChange={(e) => onSpara({ datakalla_id: e.target.value || null })}>
        <option value="">Datakälla…</option>
        {kallor.map((c) => <option key={c.id} value={c.id}>{c.namn}</option>)}
      </select>
    </div>
  );
}

function Datakallor({ kallor }: { kallor: Kalla[] }) {
  const qc = useQueryClient();
  const uppd = () => qc.invalidateQueries({ queryKey: datakallorQuery.queryKey });
  const ny = async () => {
    const { error } = await supabase.from("hallbarhets_datakalla").insert({ namn: "Ny datakälla", sortering: kallor.length + 1 });
    if (error) toast.error("Det gick inte att lägga till."); else uppd();
  };
  const spara = async (id: string, f: Partial<Kalla>) => {
    const { error } = await supabase.from("hallbarhets_datakalla").update(f).eq("id", id);
    if (error) toast.error("Det gick inte att spara."); else uppd();
  };
  const bort = async (id: string) => {
    const { error } = await supabase.from("hallbarhets_datakalla").delete().eq("id", id);
    if (error) toast.error("Det gick inte att ta bort."); else uppd();
  };
  const falt: { n: keyof Kalla; l: string; typ?: string }[] = [
    { n: "namn", l: "Namn" }, { n: "period_i_datan", l: "Period i datan" },
    { n: "senast_uppdaterad", l: "Senast uppdaterad", typ: "date" }, { n: "nasta_uppdatering", l: "Nästa uppdatering", typ: "date" },
    { n: "intervall", l: "Intervall" }, { n: "uppdateras_hur", l: "Uppdateras hur" },
  ];
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-sans text-sm font-bold">Datakällor</h3>
        <Button size="sm" variant="outline" onClick={ny}>Ny datakälla</Button>
      </div>
      {kallor.length === 0 && <p className="text-sm text-muted-foreground">Inga datakällor inlagda ännu.</p>}
      {kallor.map((c) => (
        <div key={c.id} className="grid gap-2 rounded-lg border border-border p-2 md:grid-cols-[repeat(6,1fr)_auto]">
          {falt.map((f) => (
            <Input key={f.n} type={f.typ ?? "text"} className="h-8 text-xs" placeholder={f.l} aria-label={f.l}
              defaultValue={(c[f.n] as string | null) ?? ""}
              onBlur={(e) => { const val = e.target.value.trim() || null; if (val !== c[f.n]) spara(c.id, { [f.n]: f.n === "namn" ? val ?? c.namn : val }); }} />
          ))}
          <Button size="sm" variant="ghost" onClick={() => bort(c.id)}>Ta bort</Button>
        </div>
      ))}
    </section>
  );
}
