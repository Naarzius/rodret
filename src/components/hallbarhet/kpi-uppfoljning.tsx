import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { allaKpiQuery, hallbarhetQuery } from "@/lib/hallbarhet";
import { MognadSiffror } from "./mognad-siffror";
import { MognadPerOmrade } from "./mognad-per-omrade";
import { KpiTabell } from "./kpi-tabell";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { supabase } from "@/integrations/supabase/client";

/** Svarar på frågan: går strategin att följa upp? */
export function KpiUppfoljning({ ar }: { ar: number }) {
  const omr = useQuery(hallbarhetQuery);
  const allaKpi = useQuery(allaKpiQuery);
  const { scope, scopedEnhetIds, scopeLabel } = useScope();
  const enhetIds = scope.mode === "org" ? null : [...scopedEnhetIds];
  const kopplade = useQuery({
    queryKey: ["hallbarhet-kpi-enhet", ar, enhetIds],
    enabled: !!enhetIds,
    queryFn: async () => {
      const { data, error } = await supabase.from("matt")
        .select("hallbarhets_kpi_id, verksamhetsmal!inner(enhet_id, ar)")
        .not("hallbarhets_kpi_id", "is", null)
        .eq("verksamhetsmal.ar", ar)
        .in("verksamhetsmal.enhet_id", enhetIds!);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.hallbarhets_kpi_id as string));
    },
  });
  const kpi = { data: !allaKpi.data ? undefined : !enhetIds ? allaKpi.data : kopplade.data ? allaKpi.data.filter((k) => kopplade.data!.has(k.id)) : undefined };
  const [visaAlla, setVisaAlla] = useState(false);
  const perm = usePermissions();
  if (!omr.data || !kpi.data) return <p className="text-sm text-muted-foreground">Laddar mått…</p>;
  return (
    <div className="space-y-6">
      {enhetIds && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          Visar bara KPI:er som målen för <strong>{scopeLabel}</strong> följer upp {ar}: <strong>{kpi.data.length}</strong> st. Välj Hela organisationen i "Vy för" för att se alla.
        </p>
      )}
      <MognadSiffror kpi={kpi.data} />
      <MognadPerOmrade omraden={omr.data} kpi={kpi.data} />
      {perm.arHallbarhetsansvarig && (
        <div>
          <button type="button" onClick={() => setVisaAlla((v) => !v)}
            className="flex items-center gap-1 font-sans text-sm font-semibold text-muted-foreground hover:text-foreground">
            <ChevronDown className={"h-4 w-4 transition-transform " + (visaAlla ? "" : "-rotate-90")} />
            Visa alla mått (arbetslista)
          </button>
          {visaAlla && <div className="mt-3"><KpiTabell omraden={omr.data} kpi={kpi.data} /></div>}
        </div>
      )}
      <p className="font-serif text-sm text-muted-foreground">
        Mått som saknas är inte fel valda. Men strategin kan inte följas upp på dem förrän någon börjar mäta, och det behöver vara ett beslut.
      </p>
    </div>
  );
}
