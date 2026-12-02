import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchPlaner,
  fetchRisker,
  fetchAtgarderForPlan,
  ATGARD_STATUS_LABEL,
  ATGARD_URSPRUNG_LABEL,
  ATGARD_PRIORITET_LABEL,
  ATGARD_PRIORITET_STIL,
  type RiskAtgard,
  type RiskAtgardStatus,
  type Risk,
} from "@/lib/internkontroll";

import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { CheckCircle2, Circle, Clock, XCircle, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/intern-kontroll/atgarder")({
  head: () => ({ meta: [
    { title: "Riskåtgärder | Rodret Organisationen" },
    { name: "description", content: "Följ upp riskåtgärder för vald enhet och dess underenheter." },
    { property: "og:title", content: "Riskåtgärder | Rodret Organisationen" },
    { property: "og:description", content: "Följ upp riskåtgärder för vald enhet och dess underenheter." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AtgarderPage,
});

const STATUS_ICON: Record<RiskAtgardStatus, typeof Circle> = {
  planerad: Circle,
  pagaende: Clock,
  klar: CheckCircle2,
  avbruten: XCircle,
};

const STATUS_COLOR: Record<RiskAtgardStatus, string> = {
  planerad: "text-muted-foreground",
  pagaende: "text-yellow-600",
  klar: "text-green-600",
  avbruten: "text-red-600",
};

function AtgarderPage() {
  const perm = usePermissions();
  const { scopedEnhetIds } = useScope();
  const [ar] = useValtAr();
  const [statusFilter, setStatusFilter] = useState<"__alla" | RiskAtgardStatus>("__alla");
  const [ursprungFilter, setUrsprungFilter] = useState<"__alla" | "riskatgard" | "avvikelse">(
    "__alla",
  );

  const [sok, setSok] = useState("");
  const qc = useQueryClient();

  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });
  const synligaPlaner = (planer.data ?? []).filter(
    (p) => scopedEnhetIds.has(p.enhet_id),
  );

  const risker = useQuery({
    queryKey: ["ik-risker-atg-page", synligaPlaner.map((p) => p.id).join(",")],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchRisker(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const atg = useQuery({
    queryKey: ["ik-atg-page", synligaPlaner.map((p) => p.id).join(",")],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchAtgarderForPlan(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const riskById = new Map<string, Risk>((risker.data ?? []).map((r) => [r.id, r]));

  const filtrerade = (atg.data ?? [])
    .filter((a) => statusFilter === "__alla" || a.status === statusFilter)
    .filter((a) => ursprungFilter === "__alla" || a.ursprung === ursprungFilter)
    .filter((a) => {
      if (!sok.trim()) return true;
      const q = sok.trim().toLowerCase();
      return (
        a.namn.toLowerCase().includes(q) || (a.beskrivning?.toLowerCase().includes(q) ?? false)
      );
    })
    .sort((a, b) => {
      const pa = a.prioritet ?? 2;
      const pb = b.prioritet ?? 2;
      if (pa !== pb) return pa - pb;
      return (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999");
    });


  const updateStatus = async (a: RiskAtgard, ny: RiskAtgardStatus) => {
    const payload: Partial<RiskAtgard> = { status: ny };
    if (ny === "klar" && !a.klar_at) payload.klar_at = new Date().toISOString();
    if (ny !== "klar") payload.klar_at = null;
    const { error } = await supabase.from("risk_atgard").update(payload).eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success("Status uppdaterad");
    qc.invalidateQueries({ queryKey: ["ik-atg-page"] });
  };

  const alla = atg.data ?? [];
  const idag = new Date().toISOString().slice(0, 10);
  const nyckeltal = [
    {
      label: "Försenade",
      varde: alla.filter(
        (a) => a.status !== "klar" && a.status !== "avbruten" && a.deadline && a.deadline < idag,
      ).length,
      stil: "border-red-200 bg-red-50 text-red-800",
      filter: "__alla" as const,
    },
    {
      label: "Pågående",
      varde: alla.filter((a) => a.status === "pagaende").length,
      stil: "border-amber-200 bg-amber-50 text-amber-900",
      filter: "pagaende" as const,
    },
    {
      label: "Planerade",
      varde: alla.filter((a) => a.status === "planerad").length,
      stil: "border-sky-200 bg-sky-50 text-sky-900",
      filter: "planerad" as const,
    },
    {
      label: `Klara ${ar}`,
      varde: alla.filter((a) => a.status === "klar").length,
      stil: "border-green-200 bg-green-50 text-green-800",
      filter: "klar" as const,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {nyckeltal.map((n) => (
          <button
            key={n.label}
            type="button"
            onClick={() => setStatusFilter(n.filter)}
            className={`rounded-lg border p-3 text-left transition-shadow hover:shadow-sm ${n.stil}`}
          >
            <div className="text-2xl font-extrabold leading-none">{n.varde}</div>
            <div className="mt-1 text-xs font-semibold">{n.label}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Sök åtgärd…"
          value={sok}
          onChange={(e) => setSok(e.target.value)}
          className="w-[240px] bg-card"
        />
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger className="w-[200px] bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__alla">Alla statusar</SelectItem>
            {(Object.keys(ATGARD_STATUS_LABEL) as RiskAtgardStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {ATGARD_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={ursprungFilter}
          onValueChange={(v) => setUrsprungFilter(v as typeof ursprungFilter)}
        >
          <SelectTrigger className="w-[190px] bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__alla">Alla ursprung</SelectItem>
            <SelectItem value="riskatgard">{ATGARD_URSPRUNG_LABEL.riskatgard}</SelectItem>
            <SelectItem value="avvikelse">{ATGARD_URSPRUNG_LABEL.avvikelse}</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto text-sm text-muted-foreground">
          {filtrerade.length} åtgärd{filtrerade.length === 1 ? "" : "er"}
        </div>
      </div>

      {filtrerade.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center">
          <p className="font-sans text-base font-bold text-foreground">
            Inga åtgärder att visa
          </p>
          <p className="mx-auto mt-2 max-w-xl font-serif text-sm text-muted-foreground">
            Den här sidan är en samlad att-göra-lista över alla beslutade åtgärder i
            internkontrollen. Åtgärder skapas alltid inne på en risk — antingen för att
            risknivån är för hög eller för att en kontroll visat en avvikelse. Här ser du
            dem sedan samlade för alla enheter du har behörighet till.
          </p>
          <Link
            to="/intern-kontroll/riskanalys"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-brand-red px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Gå till riskerna
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrerade.map((a) => {
            const risk = riskById.get(a.risk_id);
            const Icon = STATUS_ICON[a.status];
            return (
              <Card key={a.id}>
                <CardContent className="flex items-center gap-3 p-3">
                  <Icon className={`h-5 w-5 shrink-0 ${STATUS_COLOR[a.status]}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">{a.namn}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          a.ursprung === "avvikelse"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-border bg-muted text-muted-foreground"
                        }`}
                      >
                        {ATGARD_URSPRUNG_LABEL[a.ursprung] ?? "Riskåtgärd"}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          ATGARD_PRIORITET_STIL[a.prioritet] ?? ATGARD_PRIORITET_STIL[2]
                        }`}
                      >
                        Prio: {ATGARD_PRIORITET_LABEL[a.prioritet] ?? "Normal"}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {risk && <span className="truncate max-w-[280px]">Risk: {risk.titel}</span>}
                      {a.deadline && <span>Klar senast: {a.deadline}</span>}
                    </div>
                  </div>

                  <Select
                    value={a.status}
                    onValueChange={(v) => updateStatus(a, v as RiskAtgardStatus)}
                  >
                    <SelectTrigger className="w-[130px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(ATGARD_STATUS_LABEL) as RiskAtgardStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>
                          {ATGARD_STATUS_LABEL[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {risk && (
                    <Link
                      to="/intern-kontroll/risk/$riskId"
                      params={{ riskId: risk.id }}
                      className="text-muted-foreground hover:text-brand-red"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
